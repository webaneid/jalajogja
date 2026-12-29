import "server-only";

// Batas akses data anggota & akun publik lintas tenant.
// docs/arsitektur-anggota-upgrade.md § 2.5 + § 6. Semua fungsi fail-closed: error = lempar.

import { activeUser } from "@/lib/tenant-user";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import {
  db, members, profiles, tenants, tenantMemberships, producerLogins, importBatches, importBatchRows, createTenantDb,
} from "@jalajogja/db";

export const IDENTITY_DENIED_MESSAGE =
  "Akun login dan nomor HP/WA anggota ini tidak bisa diubah oleh admin (akun pengurus, terdaftar di tenant lain, " +
  "atau mendaftar sendiri). Minta anggota mengubahnya sendiri, atau memakai 'Lupa password'.";

/** Akun berhak khusus: pengurus di tenant mana pun, atau login produsen (memegang rekening pencairan). */
export async function isStaffAccount(authUserId: string): Promise<boolean> {
  const [producer] = await db
    .select({ authUserId: producerLogins.userId })
    .from(producerLogins)
    .where(eq(producerLogins.userId, authUserId))
    .limit(1);
  if (producer) return true;

  const all = await db.select({ slug: tenants.slug }).from(tenants);
  for (const { slug } of all) {
    const { db: tenantDb, schema } = createTenantDb(slug);
    const [row] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      // Termasuk yang sudah dicabut: menghapus akunnya ikut menghapus baris (cascade) dan nama pembuat catatan lama
      .where(eq(schema.users.betterAuthUserId, authUserId))
      .limit(1);
    if (row) return true;
  }
  return false;
}

/** Anggota yang jadi pengurus atau punya undangan pengurus: akunnya tidak boleh diklaim hanya lewat email. */
export async function holdsStaffRole(memberId: string): Promise<boolean> {
  const all = await db.select({ slug: tenants.slug }).from(tenants);
  for (const { slug } of all) {
    const { db: tenantDb, schema } = createTenantDb(slug);
    const [officer] = await tenantDb.select({ id: schema.users.id }).from(schema.users)
      .where(and(eq(schema.users.memberId, memberId), activeUser(schema))).limit(1);
    if (officer) return true;
    const [invite] = await tenantDb.select({ id: schema.tenantInvites.id }).from(schema.tenantInvites)
      .where(eq(schema.tenantInvites.memberId, memberId)).limit(1);
    if (invite) return true;
  }
  return false;
}

/** Anggota yang DIBUAT (bukan sekadar ditautkan) oleh import tenant ini. */
export async function createdByImport(tenantId: string, memberId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: importBatchRows.id })
    .from(importBatchRows)
    .innerJoin(importBatches, eq(importBatches.id, importBatchRows.batchId))
    .where(and(
      eq(importBatches.tenantId, tenantId),
      eq(importBatchRows.memberId, memberId),
      eq(importBatchRows.status, "inserted"),
      sql`${importBatchRows.data}->>'existingMemberId' IS NULL`,
    ))
    .limit(1);
  return !!row;
}

/**
 * Boleh-tidaknya admin tenant mengendalikan identitas login anggota:
 * set password, aktivasi akun, ganti nomor HP/WA (dipakai login OTP & klaim akun).
 * Keanggotaan saja TIDAK cukup — Import bisa menautkan anggota milik tenant lain.
 */
export async function canControlMemberIdentity(
  tenantId: string,
  memberId: string,
  actorUserId: string,
): Promise<boolean> {
  const [member] = await db
    .select({ authUserId: members.betterAuthUserId })
    .from(members)
    .where(eq(members.id, memberId))
    .limit(1);
  if (!member) return false;

  const memberships = await db
    .select({ tenantId: tenantMemberships.tenantId, via: tenantMemberships.registeredVia })
    .from(tenantMemberships)
    .where(eq(tenantMemberships.memberId, memberId));

  const here = memberships.find((m) => m.tenantId === tenantId);
  if (!here) return false;

  if (member.authUserId) {
    if (member.authUserId === actorUserId) return true;
    if (await isStaffAccount(member.authUserId)) return false;
  }

  const others = memberships.filter((m) => m.tenantId !== tenantId);
  // Semua anggota otomatis masuk IKPM Pusat/cabang/marhalah (auto_*) — itu bukan "dipakai tenant lain"
  const onlyAutoElsewhere = others.every((m) => m.via?.startsWith("auto_"));
  // Tenant ini membuatnya lewat admin
  if (here.via === "admin" && onlyAutoElsewhere) return true;
  // Selebihnya hanya untuk anggota yang belum punya akun: terdaftar hanya di sini, atau dibuat import tenant ini
  if (member.authUserId) return false;
  return others.length === 0 || (onlyAutoElsewhere && (await createdByImport(tenantId, memberId)));
}

/** Akun publik "milik" tenant: didaftarkan di sini atau pernah bertransaksi di sini. */
export async function isProfileVisibleToTenant(
  tenant: { id: string; slug: string },
  profileId: string,
): Promise<boolean> {
  const [profile] = await db
    .select({ registeredAtTenant: profiles.registeredAtTenant })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);
  if (!profile) return false;
  if (profile.registeredAtTenant === tenant.id) return true;

  const { db: tenantDb, schema } = createTenantDb(tenant.slug);
  const [invoice] = await tenantDb
    .select({ id: schema.invoices.id })
    .from(schema.invoices)
    .where(and(isNotNull(schema.invoices.profileId), eq(schema.invoices.profileId, profileId)))
    .limit(1);
  return !!invoice;
}

export type ProfileDeletion =
  | { ok: true; deleteAuthUserId: string | null }
  | { ok: false; error: string };

/** Hapus permanen hanya untuk akun yang didaftarkan di tenant ini. */
export async function checkProfileDeletion(tenantId: string, profileId: string): Promise<ProfileDeletion> {
  const [profile] = await db
    .select({ authUserId: profiles.betterAuthUserId, registeredAtTenant: profiles.registeredAtTenant })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);
  if (!profile || profile.registeredAtTenant !== tenantId) {
    return { ok: false, error: "Akun tidak ditemukan atau tidak didaftarkan di tenant ini." };
  }
  if (!profile.authUserId) return { ok: true, deleteAuthUserId: null };

  if (await isStaffAccount(profile.authUserId)) {
    return { ok: false, error: "Akun ini milik pengurus dan tidak bisa dihapus." };
  }
  // Login yang juga dipakai anggota IKPM tidak ikut dihapus
  const [linked] = await db
    .select({ id: members.id })
    .from(members)
    .where(eq(members.betterAuthUserId, profile.authUserId))
    .limit(1);
  return { ok: true, deleteAuthUserId: linked ? null : profile.authUserId };
}
