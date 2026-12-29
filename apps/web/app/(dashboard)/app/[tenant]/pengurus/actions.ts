"use server";

import { descendantsOf } from "@/lib/division-tree";
import { activeUser } from "@/lib/tenant-user";
import { isOfficerRole, INVALID_ROLE_MESSAGE, canManageMembership, canManageUsers, canEdit, canDelete, cleanPermissions } from "@/lib/permissions";
import { eq, and, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createTenantDb, db, tenantMemberships, upsertSetting } from "@jalajogja/db";
import { ACCESS_ENFORCEMENT_KEY } from "@/lib/dashboard-access.server";
import { currentOfficer, getTerm, grantAccess, type AccessRole, type Actor } from "@/lib/officer-term.server";
import { mayPlaceInDivision } from "@/lib/work-program-access.server";
import { officerInDates } from "@/lib/officer-dates";
import { displayOrder } from "@/lib/officer-board";
import { todayWib } from "@/lib/term-dates";
import { canonicalUuid } from "@/lib/officer-term";
import { pjDivisionGuard } from "@/lib/pj-guard.server";
import { isOfficerEligible, OFFICER_NOT_ELIGIBLE_MESSAGE } from "@/lib/officer-eligibility.server";
import { getTenantAccess } from "@/lib/tenant";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type OfficerData = {
  memberId:    string;
  divisionId:  string | null;
  position:    string;
  periodStart: string;        // YYYY-MM-DD
  periodEnd:   string | null; // YYYY-MM-DD | null = masih aktif
  isActive:    boolean;
  canSign:     boolean;
  sortOrder:   number;
};

export type DivisionData = {
  termId:      string;
  name:        string;
  code:        string | null;
  description: string | null;
  parentId:    string | null;
  sortOrder:   number;
  isActive:    boolean;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function revalidatePengurus(slug: string) {
  revalidatePath(`/app/${slug}/pengurus`, "layout");
}

const PERIOD_ERROR = "Tanggal jabatan tidak valid: tanggal akhir tidak boleh lebih awal dari tanggal mulai.";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
// Format dipaksa YYYY-MM-DD supaya aman dibandingkan sebagai teks
const CLOSED_ERROR = "Arsip periode hanya bisa dilengkapi oleh owner, ketua, atau sekretaris.";
/** Arsip boleh dilengkapi pimpinan saja; isinya tidak pernah memberi akses (hanya periode aktif yang menerapkan). */
const archiveLocked = (status: string | undefined, actor: Actor) => status === "closed" && !canManageMembership(actor);
const DIVISION_ERROR = "Akses orang ini mengikuti divisinya: hanya owner, ketua, atau sekretaris yang bisa mengubah divisinya, dan bukan untuk diri sendiri.";
const mayMoveDivision = (memberId: string, actor: Actor) =>
  actor.role === "owner" || (canManageMembership(actor) && memberId !== actor.memberId);
const PLACE_ERROR = "Divisi menentukan akses program kerja: untuk diri sendiri atau orang yang punya akun dashboard, hanya owner, ketua, atau sekretaris yang bisa menempatkannya.";
const ACCESS_ERROR = "Pengurus ini punya akses dashboard: hanya owner, ketua, atau sekretaris yang bisa mengubah statusnya, dan bukan untuk diri sendiri.";
type Invite = { url: string; phone: string | null; emailedTo?: string };

const periodInvalid = (d: OfficerData) =>
  !ISO_DATE.test(d.periodStart) || (!!d.periodEnd && (!ISO_DATE.test(d.periodEnd) || d.periodEnd < d.periodStart));

/** Pengurus milik tenant ini yang periodenya masih bisa diubah. */
async function editableOfficer(slug: string, officerId: string, actor: Actor) {
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const [officer] = await tdb.select().from(schema.officers).where(eq(schema.officers.id, officerId)).limit(1);
  if (!officer) return { error: "Pengurus tidak ditemukan." as const };
  const term = officer.termId ? await getTerm(tenantDb, officer.termId) : null;
  if (archiveLocked(term?.status, actor)) return { error: CLOSED_ERROR };
  return { officer, term, tenantDb };
}

/** Menonaktifkan/menghapus orang yang punya akses dashboard setara mencabut aksesnya. */
async function mayRevoke(slug: string, memberId: string, actor: Actor): Promise<boolean> {
  const { db: tdb, schema } = createTenantDb(slug);
  const [account] = await tdb.select({ role: schema.users.role }).from(schema.users)
    .where(and(eq(schema.users.memberId, memberId), activeUser(schema))).limit(1);
  if (!account) return true;
  if (account.role === "owner" && actor.role !== "owner") return false;
  return memberId !== actor.memberId && canManageMembership(actor);
}

async function hasAccount(slug: string, memberId: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select({ id: schema.users.id }).from(schema.users)
    .where(and(eq(schema.users.memberId, memberId), activeUser(schema))).limit(1);
  return !!row;
}

/** Divisi harus milik periode yang sama. */
async function divisionInTerm(slug: string, divisionId: string | null, termId: string | null) {
  if (!divisionId) return true;
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select({ termId: schema.divisions.termId }).from(schema.divisions)
    .where(eq(schema.divisions.id, divisionId)).limit(1);
  return !!row && row.termId === termId;
}

/** Divisi yang punya hak akses: mengisinya atau menghidupkan jabatan di dalamnya hanya oleh pengelola. */
async function divisionGrantsAccess(slug: string, divisionId: string | null) {
  if (!divisionId) return false;
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select({ permissions: schema.divisions.permissions }).from(schema.divisions)
    .where(eq(schema.divisions.id, divisionId)).limit(1);
  return Object.keys(cleanPermissions(row?.permissions)).length > 0;
}
const GRANTING_ERROR = "Divisi ini punya hak akses: hanya owner, ketua, atau sekretaris yang bisa mengisi atau mengaktifkan jabatan di dalamnya.";

const PJ_ERROR = "Divisi ini penanggung jawab notifikasi (termasuk verifikasi pembayaran): hanya owner, ketua, atau sekretaris yang bisa mengubahnya.";
/** Pelaku bukan pengelola dan salah satu divisi ini divisi penanggung jawab. */
async function pjBlocked(slug: string, actor: Actor, ...divisionIds: (string | null)[]) {
  if (canManageMembership(actor)) return false;
  const guard = await pjDivisionGuard(createTenantDb(slug));
  return divisionIds.some((id) => guard.byId(id));
}

/** Tidak lagi menjabat aktif di periode aktif → undangan yang belum diterima dibatalkan. */
async function dropPendingInvite(slug: string, memberId: string) {
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const [held] = await tdb.select({ id: schema.officers.id }).from(schema.officers)
    .where(and(eq(schema.officers.memberId, memberId), currentOfficer(tenantDb))).limit(1);
  if (!held) await tdb.delete(schema.tenantInvites)
    .where(and(eq(schema.tenantInvites.memberId, memberId), isNull(schema.tenantInvites.acceptedAt)));
}

// ─── Officer Actions ──────────────────────────────────────────────────────────

export async function updateOfficerAction(
  slug: string,
  officerId: string,
  data: OfficerData
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };
  const cleanDivisionId = canonicalUuid(data.divisionId);
  if (cleanDivisionId === undefined) return { success: false, error: "Divisi tidak valid." };
  data = { ...data, divisionId: cleanDivisionId };

  if (!data.position?.trim()) return { success: false, error: "Jabatan wajib diisi." };
  if (!data.periodStart)      return { success: false, error: "Tanggal mulai wajib diisi." };
  if (periodInvalid(data))    return { success: false, error: PERIOD_ERROR };

  const found = await editableOfficer(slug, officerId, access.tenantUser);
  if ("error" in found) return { success: false, error: found.error! };
  if (!(await divisionInTerm(slug, data.divisionId, found.officer.termId)))
    return { success: false, error: "Divisi itu bukan milik periode ini." };
  if (found.officer.accessRole === "divisi" && (data.divisionId || null) !== found.officer.divisionId
    && !mayMoveDivision(found.officer.memberId, access.tenantUser))
    return { success: false, error: DIVISION_ERROR };
  if (((data.divisionId || null) !== found.officer.divisionId || (data.isActive && !found.officer.isActive))
    && !mayPlaceInDivision(access.tenantUser, found.officer.memberId, await hasAccount(slug, found.officer.memberId)))
    return { success: false, error: PLACE_ERROR };
  if (data.isActive && ((data.divisionId || null) !== found.officer.divisionId || !found.officer.isActive)
    && !canManageMembership(access.tenantUser) && await divisionGrantsAccess(slug, data.divisionId || null))
    return { success: false, error: GRANTING_ERROR };
  if (((data.divisionId || null) !== found.officer.divisionId || data.isActive !== found.officer.isActive || displayOrder(data.sortOrder) !== displayOrder(found.officer.sortOrder))
    && await pjBlocked(slug, access.tenantUser, found.officer.divisionId, data.divisionId || null))
    return { success: false, error: PJ_ERROR };
  if (found.officer.isActive !== data.isActive && !(await mayRevoke(slug, found.officer.memberId, access.tenantUser)))
    return { success: false, error: ACCESS_ERROR };
  // Masa jabatan menentukan akses (ADR-0015): mengubah tanggalnya setara mengaktifkan/menonaktifkan
  if ((data.periodStart !== found.officer.periodStart || (data.periodEnd || null) !== found.officer.periodEnd)
    && !canManageMembership(access.tenantUser)
    && (await hasAccount(slug, found.officer.memberId) || await divisionGrantsAccess(slug, found.officer.divisionId)
      || await pjBlocked(slug, access.tenantUser, found.officer.divisionId)))
    return { success: false, error: "Masa jabatan orang ini menentukan akses: hanya owner, ketua, atau sekretaris yang bisa mengubah tanggalnya." };
  const { db, schema } = found.tenantDb;

  try {
    await db
      .update(schema.officers)
      .set({
        divisionId:  data.divisionId  || null,
        position:    data.position.trim(),
        periodStart: data.periodStart,
        periodEnd:   data.periodEnd   || null,
        isActive:    data.isActive,
        canSign:     data.canSign,
        sortOrder:   displayOrder(data.sortOrder),
        updatedAt:   new Date(),
      })
      .where(eq(schema.officers.id, officerId));

    if (!data.isActive) await dropPendingInvite(slug, found.officer.memberId);
    revalidatePengurus(slug);
    return { success: true, data: undefined };
  } catch (e) {
    console.error("updateOfficerAction:", e);
    return { success: false, error: "Gagal memperbarui pengurus." };
  }
}

export async function toggleOfficerActiveAction(
  slug: string,
  officerId: string
): Promise<ActionResult<{ isActive: boolean }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };

  const found = await editableOfficer(slug, officerId, access.tenantUser);
  if ("error" in found) return { success: false, error: found.error! };
  const newActive = !found.officer.isActive;
  if (!(await mayRevoke(slug, found.officer.memberId, access.tenantUser)))
    return { success: false, error: ACCESS_ERROR };

  if (newActive && !canManageMembership(access.tenantUser) && await divisionGrantsAccess(slug, found.officer.divisionId))
    return { success: false, error: GRANTING_ERROR };

  if (await pjBlocked(slug, access.tenantUser, found.officer.divisionId)) return { success: false, error: PJ_ERROR };

  const { db, schema } = found.tenantDb;
  await db.update(schema.officers).set({ isActive: newActive, updatedAt: new Date() }).where(eq(schema.officers.id, officerId));

  if (!newActive) await dropPendingInvite(slug, found.officer.memberId);
  revalidatePengurus(slug);
  return { success: true, data: { isActive: newActive } };
}

export async function deleteOfficerAction(
  slug: string,
  officerId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canDelete(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };

  const found = await editableOfficer(slug, officerId, access.tenantUser);
  if ("error" in found) return { success: false, error: found.error! };
  if (!(await mayRevoke(slug, found.officer.memberId, access.tenantUser))) return { success: false, error: ACCESS_ERROR };
  if (await pjBlocked(slug, access.tenantUser, found.officer.divisionId)) return { success: false, error: PJ_ERROR };
  const { db, schema } = found.tenantDb;

  // Cek apakah officer ini punya letter_signatures
  const [sig] = await db
    .select({ id: schema.letterSignatures.id })
    .from(schema.letterSignatures)
    .where(eq(schema.letterSignatures.officerId, officerId))
    .limit(1);

  if (sig) {
    return { success: false, error: "Pengurus ini sudah menandatangani surat — tidak bisa dihapus. Nonaktifkan saja." };
  }

  await db.delete(schema.officers).where(eq(schema.officers.id, officerId));

  await dropPendingInvite(slug, found.officer.memberId);
  revalidatePengurus(slug);
  return { success: true, data: undefined };
}

// ─── Peran per penugasan ──────────────────────────────────────────────────────

/** Simpan peran di semua jabatan orang ini pada periode itu; periode aktif langsung diterapkan. */
async function assignRole(slug: string, p: {
  memberId: string; termId: string; termActive: boolean; role: AccessRole | null; customRoleId: string | null; actor: Actor;
}): Promise<Invite | undefined> {
  const { db: tdb, schema } = createTenantDb(slug);
  await tdb.update(schema.officers)
    .set({ accessRole: p.role, customRoleId: p.role === "custom" ? p.customRoleId : null, updatedAt: new Date() })
    .where(and(eq(schema.officers.memberId, p.memberId), eq(schema.officers.termId, p.termId)));
  if (!p.termActive) return undefined;
  const { invite } = await grantAccess(slug, { memberId: p.memberId, role: p.role, customRoleId: p.customRoleId, actor: p.actor });
  return invite;
}

export async function setAccessRoleAction(
  slug: string, officerId: string, role: AccessRole | "none", customRoleId?: string,
): Promise<ActionResult<{ invite?: Invite }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageMembership(access.tenantUser)) return { success: false, error: "Hanya owner, ketua, atau sekretaris yang bisa mengatur peran." };
  if (role !== "none" && !isOfficerRole(role)) return { success: false, error: INVALID_ROLE_MESSAGE };
  if (role === "custom" && !customRoleId) return { success: false, error: "Role kustom wajib dipilih." };

  const found = await editableOfficer(slug, officerId, access.tenantUser);
  if ("error" in found) return { success: false, error: found.error! };
  if (!found.term) return { success: false, error: "Pengurus ini belum masuk periode." };
  // Role kustom sekarang untuk staf; pengurus yang sudah memakainya boleh bertahan
  if (role === "custom" && found.officer.accessRole !== "custom")
    return { success: false, error: "Role kustom hanya untuk staf. Pengurus memakai \"Ikut Divisi\"." };
  if (found.officer.memberId === access.tenantUser.memberId) return { success: false, error: "Tidak bisa mengubah peran diri sendiri." };
  if (role !== "none" && !found.officer.isActive) return { success: false, error: "Pengurus nonaktif tidak bisa diberi akses." };

  let invite: Invite | undefined;
  try {
    invite = await assignRole(slug, {
      memberId: found.officer.memberId, termId: found.term.id, termActive: found.term.status === "active",
      role: role === "none" ? null : role, customRoleId: customRoleId ?? null, actor: access.tenantUser,
    });
  } catch (e) {
    console.error("setAccessRoleAction:", e instanceof Error ? e.message : "unknown");
    return { success: false, error: "Akses tidak bisa dihapus karena akun ini sudah membuat data. Nonaktifkan jabatannya (dengan penegakan akses menyala)." };
  }
  revalidatePengurus(slug);
  return { success: true, data: { invite } };
}

// ─── Buat Pengurus + Aktifkan Akun Sekaligus ─────────────────────────────────

export type OfficerWithAccountData = OfficerData & {
  termId:                string;
  replaceOfficerId?:     string; // "Ganti pengurus": penugasan lama ditutup
  // Jika activate = true, isi field di bawah
  activate:              boolean;
  activationRole?:       AccessRole;
};

export async function createOfficerWithAccountAction(
  slug: string,
  data: OfficerWithAccountData
): Promise<ActionResult<{ officerId: string; invite?: Invite }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "pengurus")) return { success: false, error: "Akses ditolak." };
  const cleanDivisionId = canonicalUuid(data.divisionId);
  if (cleanDivisionId === undefined) return { success: false, error: "Divisi tidak valid." };
  data = { ...data, divisionId: cleanDivisionId };
  const actor = access.tenantUser;

  if (!data.memberId?.trim()) return { success: false, error: "Anggota wajib dipilih." };
  if (!data.position?.trim()) return { success: false, error: "Jabatan wajib diisi." };
  if (!data.periodStart)      return { success: false, error: "Tanggal mulai wajib diisi." };
  if (periodInvalid(data))    return { success: false, error: PERIOD_ERROR };

  // Postgres tak membedakan huruf besar pada UUID — samakan dulu sebelum dibandingkan dengan diri sendiri
  data = { ...data, memberId: data.memberId.trim().toLowerCase() };
  const isSelf = data.memberId === actor.memberId;
  if (data.activate) {
    if (!canManageMembership(actor))
      return { success: false, error: "Hanya owner, ketua, atau sekretaris yang bisa memberi akses dashboard." };
    if (!data.activationRole) return { success: false, error: "Role wajib dipilih." };
    if (!isOfficerRole(data.activationRole) || data.activationRole === "custom") return { success: false, error: INVALID_ROLE_MESSAGE };
    if (isSelf && actor.role !== "owner") return { success: false, error: "Tidak bisa memberi peran untuk diri sendiri." };
  }

  const tenantDbHandle = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantDbHandle;
  const term = await getTerm(tenantDbHandle, data.termId);
  if (!term) return { success: false, error: "Buat periode kepengurusan dulu." };
  if (archiveLocked(term.status, access.tenantUser)) return { success: false, error: CLOSED_ERROR };
  if (!(await divisionInTerm(slug, data.divisionId, term.id))) return { success: false, error: "Divisi itu bukan milik periode ini." };

  if (!(await isOfficerEligible(access.tenant, data.memberId)))
    return { success: false, error: OFFICER_NOT_ELIGIBLE_MESSAGE };

  // Validasi member ada di tenant
  const [membership] = await db
    .select({ memberId: tenantMemberships.memberId })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, access.tenant.id), eq(tenantMemberships.memberId, data.memberId)))
    .limit(1);
  if (!membership) return { success: false, error: "Anggota tidak ditemukan di cabang ini." };

  let replaced: { id: string; periodStart: string } | null = null;
  let replacedDivisionId: string | null = null;
  if (data.replaceOfficerId) {
    const found = await editableOfficer(slug, data.replaceOfficerId, actor);
    if ("error" in found) return { success: false, error: found.error! };
    if (found.officer.termId !== term.id) return { success: false, error: "Pengurus yang diganti bukan dari periode ini." };
    if (found.officer.memberId === data.memberId) return { success: false, error: "Pengganti harus orang lain." };
    if (!(await mayRevoke(slug, found.officer.memberId, actor))) return { success: false, error: ACCESS_ERROR };
    replaced = { id: found.officer.id, periodStart: found.officer.periodStart };
    replacedDivisionId = found.officer.divisionId;
  }

  const [linked] = await tenantDb.select({ id: schema.users.id, role: schema.users.role, customRoleId: schema.users.customRoleId })
    .from(schema.users).where(and(eq(schema.users.memberId, data.memberId), activeUser(schema))).limit(1);
  // Jabatan baru menghidupkan akses akun yang sedang tidak menjabat → hanya pengelola
  if (linked && linked.role !== "owner" && data.isActive && !isSelf && !canManageMembership(actor)) {
    const [held] = await tenantDb.select({ id: schema.officers.id }).from(schema.officers)
      .where(and(eq(schema.officers.memberId, data.memberId), eq(schema.officers.termId, term.id), eq(schema.officers.isActive, true), officerInDates(schema))).limit(1);
    if (!held) return { success: false, error: "Orang ini punya akun dashboard: hanya owner, ketua, atau sekretaris yang bisa menambahkannya." };
  }
  if (!mayPlaceInDivision(actor, data.memberId, !!linked)) return { success: false, error: PLACE_ERROR };
  // Peran yang sudah ada di periode ini berlaku juga untuk jabatan tambahan
  const [sibling] = await tenantDb.select({ accessRole: schema.officers.accessRole, customRoleId: schema.officers.customRoleId })
    .from(schema.officers)
    .where(and(eq(schema.officers.memberId, data.memberId), eq(schema.officers.termId, term.id))).limit(1);
  // Jabatan baru di sebuah divisi menambah hak akses orang yang aksesnya mengikuti divisi
  if (sibling?.accessRole === "divisi" && data.divisionId && !mayMoveDivision(data.memberId, actor))
    return { success: false, error: DIVISION_ERROR };
  if (!canManageMembership(actor) && await divisionGrantsAccess(slug, data.divisionId))
    return { success: false, error: GRANTING_ERROR };
  if (await pjBlocked(slug, actor, data.divisionId, replacedDivisionId)) return { success: false, error: PJ_ERROR };
  // Menambahkan diri sendiri hanya mencatat peran yang sedang dipegang, tidak mengubahnya
  const own = isSelf && canManageMembership(actor) && linked && linked.role !== "owner"
    ? { accessRole: linked.role as AccessRole, customRoleId: linked.customRoleId } : null;

  try {
    const officerId = await tenantDb.transaction(async (tx) => {
      const [officer] = await tx
        .insert(schema.officers)
        .values({
          termId:      term.id,
          memberId:    data.memberId,
          divisionId:  data.divisionId  || null,
          position:    data.position.trim(),
          periodStart: data.periodStart,
          periodEnd:   data.periodEnd   || null,
          isActive:    data.isActive,
          canSign:     data.canSign,
          sortOrder:   displayOrder(data.sortOrder),
          userId:      linked?.id ?? null,
          ...(sibling?.accessRole ? sibling : own ?? {}),
        })
        .returning({ id: schema.officers.id });
      if (replaced) {
        const today = todayWib();
        // Di arsip, jabatan lama ditutup pada akhir periodenya, bukan hari ini
        const until = term.endDate && term.endDate < today ? term.endDate : today;
        await tx.update(schema.officers)
          .set({ isActive: false, periodEnd: until < replaced.periodStart ? replaced.periodStart : until, updatedAt: new Date() })
          .where(eq(schema.officers.id, replaced.id));
      }
      return officer!.id;
    });
    if (replaced) {
      const [old] = await tenantDb.select({ memberId: schema.officers.memberId }).from(schema.officers)
        .where(eq(schema.officers.id, replaced.id)).limit(1);
      if (old) await dropPendingInvite(slug, old.memberId);
    }

    let invite: Invite | undefined;
    if (data.activate && !isSelf) {
      try {
        invite = await assignRole(slug, {
          memberId: data.memberId, termId: term.id, termActive: term.status === "active",
          role: data.activationRole!, customRoleId: null, actor,
        });
      } catch (e) {
        console.error("createOfficerWithAccountAction akses:", e);
        revalidatePengurus(slug);
        return { success: false, error: "Pengurus tersimpan, tetapi akses gagal diberikan. Atur dari halaman edit pengurus." };
      }
    }

    revalidatePengurus(slug);
    return { success: true, data: { officerId, invite } };
  } catch (e) {
    console.error("createOfficerWithAccountAction:", e);
    return { success: false, error: "Gagal menyimpan pengurus." };
  }
}

// ─── Division Actions ─────────────────────────────────────────────────────────

async function divisionLocked(slug: string, divisionId: string, actor: Actor) {
  const tenantDb = createTenantDb(slug);
  const [row] = await tenantDb.db.select({ termId: tenantDb.schema.divisions.termId }).from(tenantDb.schema.divisions)
    .where(eq(tenantDb.schema.divisions.id, divisionId)).limit(1);
  return !!row?.termId && archiveLocked((await getTerm(tenantDb, row.termId))?.status, actor);
}

async function sameTerm(slug: string, divisionId: string, parentId: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select({ termId: schema.divisions.termId }).from(schema.divisions)
    .where(eq(schema.divisions.id, divisionId)).limit(1);
  return divisionInTerm(slug, parentId, row?.termId ?? null);
}

const PARENT_ERROR = "Induk divisi hanya bisa diatur oleh owner, ketua, atau sekretaris.";

export async function createDivisionAction(
  slug: string,
  data: DivisionData
): Promise<ActionResult<{ divisionId: string }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };

  if (!data.name?.trim()) return { success: false, error: "Nama divisi wajib diisi." };

  const tenantDb = createTenantDb(slug);
  const term = await getTerm(tenantDb, data.termId);
  if (!term) return { success: false, error: "Buat periode kepengurusan dulu." };
  if (archiveLocked(term.status, access.tenantUser)) return { success: false, error: CLOSED_ERROR };
  const parentId = canonicalUuid(data.parentId);
  if (parentId === undefined || !(await divisionInTerm(slug, parentId, term.id))) return { success: false, error: "Induk divisi bukan milik periode ini." };
  if (parentId && !canManageMembership(access.tenantUser)) return { success: false, error: PARENT_ERROR };
  const { db, schema } = tenantDb;
  if (!canManageMembership(access.tenantUser) && (await pjDivisionGuard(tenantDb)).byName(data.name))
    return { success: false, error: PJ_ERROR };

  try {
    const [div] = await db
      .insert(schema.divisions)
      .values({
        termId:      term.id,
        name:        data.name.trim(),
        code:        data.code?.trim()        || null,
        description: data.description?.trim() || null,
        parentId,
        sortOrder:   data.sortOrder,
        isActive:    data.isActive,
      })
      .returning({ id: schema.divisions.id });

    revalidatePengurus(slug);
    return { success: true, data: { divisionId: div.id } };
  } catch (e) {
    console.error("createDivisionAction:", e);
    return { success: false, error: "Gagal menyimpan divisi." };
  }
}

export async function updateDivisionAction(
  slug: string,
  divisionId: string,
  data: DivisionData
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };
  const cleanId = canonicalUuid(divisionId);
  if (!cleanId) return { success: false, error: "Divisi tidak valid." };
  divisionId = cleanId;

  if (!data.name?.trim()) return { success: false, error: "Nama divisi wajib diisi." };

  if (await divisionLocked(slug, divisionId, access.tenantUser)) return { success: false, error: CLOSED_ERROR };
  const parentId = canonicalUuid(data.parentId);
  if (parentId === undefined || (parentId && !(await sameTerm(slug, divisionId, parentId))))
    return { success: false, error: "Induk divisi bukan milik periode ini." };
  const { db, schema } = createTenantDb(slug);
  const [current] = await db.select({ name: schema.divisions.name, isActive: schema.divisions.isActive, permissions: schema.divisions.permissions,
    parentId: schema.divisions.parentId, termId: schema.divisions.termId })
    .from(schema.divisions).where(eq(schema.divisions.id, divisionId)).limit(1);
  // Mematikan divisi yang ada dalam hierarki ikut mencabut atau memulihkan hak mengesahkan
  if (current && current.isActive !== data.isActive && !canManageMembership(access.tenantUser)) {
    const [child] = await db.select({ id: schema.divisions.id }).from(schema.divisions)
      .where(eq(schema.divisions.parentId, divisionId)).limit(1);
    if (current.parentId || child)
      return { success: false, error: "Divisi ini ada dalam hierarki: hanya owner, ketua, atau sekretaris yang bisa mengaktifkan/menonaktifkannya." };
  }
  if (current && current.parentId !== parentId) {
    // Induk menentukan siapa yang mengesahkan program kerja (ADR-0014)
    if (!canManageMembership(access.tenantUser)) return { success: false, error: PARENT_ERROR };
    if (parentId) {
      const all = await db.select({ id: schema.divisions.id, parentId: schema.divisions.parentId })
        .from(schema.divisions).where(current.termId ? eq(schema.divisions.termId, current.termId) : undefined);
      if (parentId === divisionId || descendantsOf(all, [divisionId]).includes(parentId))
        return { success: false, error: "Induk tidak boleh divisi itu sendiri atau divisi di bawahnya." };
    }
  }
  if (current && current.isActive !== data.isActive && Object.keys(cleanPermissions(current.permissions)).length
    && !canManageUsers(access.tenantUser))
    return { success: false, error: "Divisi ini punya hak akses: hanya owner atau ketua yang bisa mengaktifkan/menonaktifkannya." };

  if (current && !canManageMembership(access.tenantUser)
    && (current.name !== data.name.trim() || current.isActive !== data.isActive)) {
    const guard = await pjDivisionGuard(createTenantDb(slug));
    if (guard.byId(divisionId) || guard.byName(data.name)) return { success: false, error: PJ_ERROR };
  }

  await db
    .update(schema.divisions)
    .set({
      name:        data.name.trim(),
      code:        data.code?.trim()        || null,
      description: data.description?.trim() || null,
      parentId,
      sortOrder:   data.sortOrder,
      isActive:    data.isActive,
      updatedAt:   new Date(),
    })
    .where(eq(schema.divisions.id, divisionId));

  revalidatePengurus(slug);
  return { success: true, data: undefined };
}

export async function setDivisionPermissionsAction(
  slug: string, divisionId: string, permissions: Record<string, string>,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Hanya owner atau ketua yang bisa mengatur hak akses divisi." };
  if (await divisionLocked(slug, divisionId, access.tenantUser)) return { success: false, error: CLOSED_ERROR };

  const { db, schema } = createTenantDb(slug);
  const updated = await db.update(schema.divisions)
    .set({ permissions: cleanPermissions(permissions), updatedAt: new Date() })
    .where(eq(schema.divisions.id, divisionId)).returning({ id: schema.divisions.id });
  if (!updated.length) return { success: false, error: "Divisi tidak ditemukan." };
  revalidatePath(`/app/${slug}`, "layout");
  return { success: true, data: undefined };
}

export async function deleteDivisionAction(
  slug: string,
  divisionId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canDelete(access.tenantUser, "pengurus")) return { success: false as const, error: "Akses ditolak." };
  const cleanId = canonicalUuid(divisionId);
  if (!cleanId) return { success: false, error: "Divisi tidak valid." };
  divisionId = cleanId;

  if (await divisionLocked(slug, divisionId, access.tenantUser)) return { success: false, error: CLOSED_ERROR };
  const { db, schema } = createTenantDb(slug);

  // Cek apakah masih ada officer di divisi ini
  const [officer] = await db
    .select({ id: schema.officers.id })
    .from(schema.officers)
    .where(eq(schema.officers.divisionId, divisionId))
    .limit(1);

  if (officer) {
    return { success: false, error: "Divisi masih memiliki pengurus — pindahkan atau hapus pengurus dulu." };
  }

  if (await pjBlocked(slug, access.tenantUser, divisionId)) return { success: false, error: PJ_ERROR };

  const [program] = await db.select({ id: schema.workPrograms.id }).from(schema.workPrograms)
    .where(eq(schema.workPrograms.divisionId, divisionId)).limit(1);
  if (program) return { success: false, error: "Divisi sudah punya program kerja — nonaktifkan saja, atau hapus programnya dulu." };

  // FK induk ON DELETE SET NULL: menghapus induk diam-diam mengubah siapa yang mengesahkan
  const [child] = await db.select({ id: schema.divisions.id }).from(schema.divisions)
    .where(eq(schema.divisions.parentId, divisionId)).limit(1);
  if (child) return { success: false, error: "Masih ada divisi di bawahnya — pindahkan induknya dulu." };

  await db.delete(schema.divisions).where(eq(schema.divisions.id, divisionId));

  revalidatePengurus(slug);
  return { success: true, data: undefined };
}

// ─── Penegakan akses menurut periode ─────────────────────────────────────────

export async function setAccessEnforcementAction(slug: string, enabled: boolean): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (access.tenantUser.role !== "owner") return { success: false, error: "Hanya owner yang bisa menyalakan atau mematikan penegakan akses." };
  await upsertSetting(createTenantDb(slug), ACCESS_ENFORCEMENT_KEY, "general", enabled === true);
  revalidatePath(`/app/${slug}`, "layout");
  return { success: true, data: undefined };
}
