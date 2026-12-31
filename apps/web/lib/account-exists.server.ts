import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { db, members, user, profiles, tenants, tenantMemberships, createTenantDb, getSettings } from "@jalajogja/db";
import { accountsByPhone } from "@/lib/find-user-by-phone";
import { normalizePhone } from "@/lib/phone";

/** Akun-akun ini milik anggota IKPM? */
export async function anyIsMember(userIds: string[]): Promise<boolean> {
  if (!userIds.length) return false;
  const [row] = await db.select({ id: members.id }).from(members).where(inArray(members.betterAuthUserId, userIds)).limit(1);
  return !!row;
}

export async function emailIsMember(email: string): Promise<boolean> {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return anyIsMember(rows.map((r) => r.id));
}

/**
 * Nama tenant tempat akun pertama terdaftar; null = tidak diketahui. Sengaja tidak bergantung pada tenant yang sedang
 * dibuka: kalau bergantung, daftar komunitas seseorang bisa ditebak dengan mengganti-ganti slug.
 */
async function tenantNameOf(userId: string) {
  const [m] = await db.select({ name: tenants.name }).from(members)
    .innerJoin(tenantMemberships, eq(tenantMemberships.memberId, members.id))
    .innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
    .where(and(eq(members.betterAuthUserId, userId), eq(tenants.isActive, true)))
    .orderBy(tenantMemberships.createdAt).limit(1);
  if (m) return m.name;
  const [p] = await db.select({ name: tenants.name }).from(profiles)
    .innerJoin(tenants, eq(tenants.id, profiles.registeredAtTenant))
    .where(and(eq(profiles.betterAuthUserId, userId), eq(tenants.isActive, true))).limit(1);
  return p?.name ?? null;
}

const HELP = "Jika ada kesulitan, hubungi admin kami.";

/**
 * Email / nomor pendaftar sudah punya akun? (docs/arsitektur-akun.md § "Pesan pendaftaran")
 * sync = keduanya menunjuk akun yang sama. null = tidak ada konflik.
 */
export async function registrationConflict(email: string, phones: (string | null)[]) {
  const [byEmail] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  const byPhone: string[] = [];
  for (const p of new Set(phones)) if (p) byPhone.push(...(await accountsByPhone(p)));
  if (!byEmail && !byPhone.length) return null;

  const sync = !!byEmail && byPhone.includes(byEmail.id);
  let error: string;
  if (sync) {
    const name = await tenantNameOf(byEmail!.id);
    error = `Email ${email} sudah terdaftar${name ? ` di platform ${name}` : ""}. Anda tidak perlu mendaftar ulang, masukkan email dan password Anda untuk melanjutkan pendaftaran.`;
  } else {
    error = `${byEmail ? "Email" : "Nomor WhatsApp"} sudah terdaftar, tetapi tidak sinkron antara email dan nomor HP. ${HELP}`;
  }
  return { code: "account_exists" as const, error, sync };
}

/** Nomor WhatsApp admin tenant (Pengaturan → Kontak) untuk tombol bantuan; null = belum diisi. */
export async function adminWhatsapp(slug: string) {
  const [t] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!t) return null;
  const contact = await getSettings(createTenantDb(slug), "contact");
  const raw = contact["contact_whatsapp"] || contact["contact_phone"];
  const phone = typeof raw === "string" ? normalizePhone(raw) : null;
  return phone?.startsWith("+628") || (phone && contact["contact_whatsapp"]) ? phone : null;
}
