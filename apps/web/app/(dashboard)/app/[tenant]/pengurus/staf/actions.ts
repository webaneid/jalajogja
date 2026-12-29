"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { createTenantDb, db, user as authUser } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, isAssignableRole, INVALID_ROLE_MESSAGE } from "@/lib/permissions";
import { getTerm } from "@/lib/officer-term.server";
import { canonicalUuid } from "@/lib/officer-term";
import { isMemberEmail, sendStaffInvite, staffFromMember, syncStaffAccess } from "@/lib/officer-staff.server";
import { isValidEmailAddress } from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/phone";

type Result<T = object> = ({ success: true } & T) | { success: false; error: string };
const DENIED = { success: false as const, error: "Akses ditolak." };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEND_FAILED = "Email undangan gagal dikirim (email platform). Coba kirim ulang nanti.";

async function manager(slug: string) {
  const access = await getTenantAccess(slug);
  return access && canManageMembership(access.tenantUser) ? access : null;
}
const refresh = (slug: string) => revalidatePath(`/app/${slug}/pengurus/staf`);

/** Baris milik orang yang sama: emailnya bisa berbeda antar periode, jadi anggota & akunnya ikut dicocokkan. */
function samePerson(
  schema: ReturnType<typeof createTenantDb>["schema"],
  p: { email: string; memberId: string | null; authUserId: string | null },
) {
  return or(
    eq(schema.officerStaff.email, p.email),
    p.memberId ? eq(schema.officerStaff.memberId, p.memberId) : undefined,
    p.authUserId ? eq(schema.officerStaff.authUserId, p.authUserId) : undefined,
  );
}

/** Staf milik tenant ini yang periodenya belum Selesai. */
async function editable(slug: string, staffId: string) {
  if (!UUID_RE.test(staffId)) return null;
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const [staff] = await tdb.select().from(schema.officerStaff).where(eq(schema.officerStaff.id, staffId)).limit(1);
  const term = staff ? await getTerm(tenantDb, staff.termId) : null;
  return staff && term && term.status !== "closed" ? { staff, term, tenantDb } : null;
}

export async function addStaffAction(slug: string, data: {
  termId: string; memberId?: string; name: string; email: string; phone: string; position: string;
  role: "ketua" | "sekretaris" | "bendahara" | "custom"; customRoleId?: string;
}): Promise<Result<{ notice: string }>> {
  const access = await manager(slug);
  if (!access) return DENIED;
  // Dipilih dari anggota → nama, email, nomor diambil dari data anggota, bukan dari kiriman klien
  const memberId = canonicalUuid(data.memberId);
  if (memberId === undefined) return { success: false, error: "Anggota tidak valid." };
  const person = memberId ? await staffFromMember(access.tenant.id, memberId) : null;
  if (memberId && !person) return { success: false, error: "Anggota tidak ditemukan di organisasi ini." };
  if (person && !person.email) return { success: false, error: "Anggota ini belum punya email. Isi dulu di data anggota." };
  if (memberId && memberId === access.tenantUser.memberId) return { success: false, error: "Tidak bisa menambahkan diri sendiri sebagai staf." };

  const name = (person?.name ?? data.name)?.trim().slice(0, 100);
  const position = data.position?.trim().slice(0, 100);
  const email = (person?.email ?? data.email)?.trim().toLowerCase() ?? "";
  if (!name || !position) return { success: false, error: "Nama dan jabatan wajib diisi." };
  if (!isValidEmailAddress(email)) return { success: false, error: "Email tidak valid." };
  if (!isAssignableRole(data.role)) return { success: false, error: INVALID_ROLE_MESSAGE };
  if (data.role === "custom" && !data.customRoleId) return { success: false, error: "Role kustom wajib dipilih." };

  const [me] = await db.select({ email: authUser.email }).from(authUser).where(eq(authUser.id, access.userId)).limit(1);
  if (me?.email.toLowerCase() === email) return { success: false, error: "Tidak bisa menambahkan diri sendiri sebagai staf." };

  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const term = await getTerm(tenantDb, data.termId);
  if (!term || term.status === "closed") return { success: false, error: "Periode tidak bisa diubah." };
  if (!memberId && await isMemberEmail(access.tenant.id, email))
    return { success: false, error: "Email ini milik anggota. Tambahkan lewat pilihan \"Dari anggota\"." };
  if (memberId) {
    const [officer] = await tdb.select({ id: schema.officers.id }).from(schema.officers)
      .where(and(eq(schema.officers.memberId, memberId), eq(schema.officers.termId, term.id), eq(schema.officers.isActive, true))).limit(1);
    if (officer) return { success: false, error: "Orang ini sudah menjadi pengurus di periode tersebut." };
  }
  const [dup] = await tdb.select({ id: schema.officerStaff.id }).from(schema.officerStaff)
    .where(and(eq(schema.officerStaff.termId, term.id), samePerson(schema, { email, memberId, authUserId: person?.authUserId ?? null }))).limit(1);
  if (dup) return { success: false, error: "Orang ini sudah ada di periode tersebut." };

  // Sudah punya akun (anggota, atau staf yang pernah menerima undangan) → akunnya dipakai, tanpa undangan
  const [known] = person ? [{ authUserId: person.authUserId }] : await tdb.select({ authUserId: schema.officerStaff.authUserId })
    .from(schema.officerStaff)
    .where(and(eq(schema.officerStaff.email, email), isNotNull(schema.officerStaff.authUserId))).limit(1);
  const [staff] = await tdb.insert(schema.officerStaff).values({
    termId: term.id, memberId, name, email, position, phone: normalizePhone((person ? person.phone : data.phone) ?? ""),
    accessRole: data.role, customRoleId: data.role === "custom" ? data.customRoleId : null,
    authUserId: known?.authUserId ?? null,
  }).returning();

  let notice = "Tersimpan. Undangan dikirim saat periode mulai berlaku.";
  if (term.status === "active") {
    if (staff!.authUserId) {
      await syncStaffAccess(slug, staff!.authUserId, staff!.accessRole, staff!.customRoleId, staff!.memberId);
      notice = "Tersimpan. Akses dashboard aktif.";
    } else {
      notice = (await sendStaffInvite(slug, staff!.id)) ? `Tersimpan. Undangan dikirim ke ${email}.` : SEND_FAILED;
    }
  }
  refresh(slug);
  return { success: true, notice };
}

export async function setStaffActiveAction(slug: string, staffId: string, isActive: boolean): Promise<Result> {
  const access = await manager(slug);
  if (!access) return DENIED;
  const found = await editable(slug, staffId);
  if (!found) return { success: false, error: "Staf tidak ditemukan atau periodenya sudah selesai." };
  if (found.staff.authUserId === access.userId) return { success: false, error: "Tidak bisa mengubah status diri sendiri." };
  const { staff, term, tenantDb } = found;
  await tenantDb.db.update(tenantDb.schema.officerStaff)
    .set({ isActive, inviteToken: null, inviteExpiresAt: null, updatedAt: new Date() })
    .where(eq(tenantDb.schema.officerStaff.id, staff.id));
  if (term.status === "active") {
    if (isActive && staff.authUserId) await syncStaffAccess(slug, staff.authUserId, staff.accessRole, staff.customRoleId, staff.memberId);
    // Diberhentikan: rencana di periode Draf ikut nonaktif agar tidak hidup lagi saat diaktifkan
    if (!isActive) {
      const { db: tdb, schema } = tenantDb;
      await tdb.update(schema.officerStaff).set({ isActive: false, inviteToken: null, updatedAt: new Date() })
        .where(and(samePerson(schema, staff), inArray(schema.officerStaff.termId,
          tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms).where(eq(schema.officerTerms.status, "draft")))));
    }
  }
  refresh(slug);
  return { success: true };
}

export async function deleteStaffAction(slug: string, staffId: string): Promise<Result> {
  if (!(await manager(slug))) return DENIED;
  const found = await editable(slug, staffId);
  if (!found) return { success: false, error: "Staf tidak ditemukan atau periodenya sudah selesai." };
  const { staff, tenantDb } = found;
  // Akses staf dihitung dari barisnya: baris terakhir milik sebuah akun tidak boleh hilang
  if (staff.authUserId) {
    const { db: tdb, schema } = tenantDb;
    const [other] = await tdb.select({ id: schema.officerStaff.id }).from(schema.officerStaff)
      .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officerStaff.termId))
      .where(and(eq(schema.officerStaff.authUserId, staff.authUserId), ne(schema.officerStaff.id, staff.id),
        ne(schema.officerTerms.status, "draft"))).limit(1);
    if (!other) return { success: false, error: "Staf ini sudah menerima undangan — nonaktifkan saja agar riwayatnya tetap ada." };
  }
  await tenantDb.db.delete(tenantDb.schema.officerStaff).where(eq(tenantDb.schema.officerStaff.id, staff.id));
  refresh(slug);
  return { success: true };
}

export async function resendStaffInviteAction(slug: string, staffId: string): Promise<Result<{ notice: string }>> {
  if (!(await manager(slug))) return DENIED;
  const found = await editable(slug, staffId);
  if (!found || found.term.status !== "active") return { success: false, error: "Undangan hanya untuk periode aktif." };
  if (!checkRateLimit(`staff-invite:${found.staff.id}`, 3, 15 * 60_000).allowed)
    return { success: false, error: "Terlalu sering. Coba lagi 15 menit lagi." };
  if (!(await sendStaffInvite(slug, found.staff.id))) return { success: false, error: SEND_FAILED };
  refresh(slug);
  return { success: true, notice: `Undangan dikirim ke ${found.staff.email}.` };
}
