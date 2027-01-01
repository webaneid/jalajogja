import "server-only";

// Membuat tenant + schema + keanggotaan otomatis. Dipakai platform admin (buat manual) dan persetujuan pengajuan.
// PEMANGGIL wajib sudah memeriksa hak akses platform.
import { and, eq, sql } from "drizzle-orm";
import { db, tenants, members, tenantMemberships, createTenantSchemaInDb } from "@jalajogja/db";
import type { TenantType, MarhalahPeriod } from "@jalajogja/db";

// Alamat yang dipakai halaman platform sendiri — tidak boleh jadi slug tenant
export const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "daftar", "documentation", "dokumentasi", "fonts", "login", "masuk", "mulai",
  "platform", "platform-applications", "privasi", "register", "syarat", "tentang",
]);

export async function provisionTenant(input: {
  name: string; slug: string; tenantType: TenantType; marhalahYear: number | null;
  marhalahPeriod: string | null; parentTenantId: string | null; refCabangId: string | null;
}): Promise<{ error: string } | { id: string; slug: string }> {
  const { name, slug, tenantType, marhalahYear, marhalahPeriod, parentTenantId, refCabangId } = input;
  try {
    const [inserted] = await db.insert(tenants).values({
      name,
      slug,
      tenantType,
      marhalahYear:   marhalahYear ?? undefined,
      marhalahPeriod: (marhalahPeriod || undefined) as MarhalahPeriod | undefined,
      parentTenantId: parentTenantId ?? undefined,
      refCabangId:    refCabangId ?? undefined,
      isActive:       true,
    }).returning({ id: tenants.id, slug: tenants.slug });

    // Provisioning schema database untuk tenant baru
    await createTenantSchemaInDb(db, slug);

    // ── Auto-populate: cabang → anggota yang sudah terdaftar di cabang ini ──
    if (tenantType === "cabang" && refCabangId) {
      const eligible = await db
        .select({ id: members.id })
        .from(members)
        .where(eq(members.primaryCabangRefId, refCabangId));

      if (eligible.length > 0) {
        await db.insert(tenantMemberships).values(
          eligible.map(({ id }) => ({
            tenantId:       inserted.id,
            memberId:       id,
            status:         "active" as const,
            registeredVia:  "auto_cabang" as const,
            membershipType: "cabang" as const,
          }))
        ).onConflictDoNothing();
      }
    }

    // ── Auto-populate: marhalah → semua anggota dengan tahun lulus yang sama ──
    if (tenantType === "marhalah" && marhalahYear) {
      const eligible = await db
        .select({ id: members.id })
        .from(members)
        .where(
          marhalahPeriod
            ? and(
                eq(members.graduationYear, marhalahYear),
                eq(members.graduationPeriod, marhalahPeriod as MarhalahPeriod),
              )
            : eq(members.graduationYear, marhalahYear),
        );

      if (eligible.length > 0) {
        await db.insert(tenantMemberships).values(
          eligible.map(({ id }) => ({
            tenantId:       inserted.id,
            memberId:       id,
            status:         "active" as const,
            registeredVia:  "auto_marhalah" as const,
            membershipType: "marhalah" as const,
          }))
        ).onConflictDoNothing();
      }
    }

    // ── Auto-populate: pusat → SEMUA anggota, TANPA syarat apa pun ─────────
    // Backfill retroaktif — SELURUH public.members, bukan subset seperti cabang/marhalah di
    // atas. Raw SQL INSERT...SELECT (server-side, bukan tarik semua baris ke Node dulu) karena
    // skalanya berpotensi jauh lebih besar. Lihat docs/arsitektur-backbone-ikpm.md §
    // "Tenant Khusus: IKPM Pusat — Keanggotaan Tanpa Batas" § 4.
    if (tenantType === "pusat") {
      await db.execute(sql`
        INSERT INTO public.tenant_memberships (tenant_id, member_id, status, registered_via, membership_type)
        SELECT ${inserted.id}::uuid, id, 'active', 'auto_pusat', 'pusat'
        FROM public.members
        ON CONFLICT DO NOTHING
      `);
    }

    return { id: inserted.id, slug: inserted.slug };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return { error: "Slug sudah digunakan (atau IKPM Pusat sudah ada sebelumnya)." };
    }
    return { error: "Gagal membuat tenant. " + msg };
  }
}
