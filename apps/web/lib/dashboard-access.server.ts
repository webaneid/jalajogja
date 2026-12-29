import "server-only";

// Penentu akses dashboard berdasarkan periode (docs/rencana-pengurus-periode.md § 2, ADR-0009/0010).
// SATU fungsi untuk semua pintu; dihitung tiap permintaan, bukan dengan menghapus akun.
import { REVOKED_ROLE } from "@/lib/tenant-user";
import { officerInDates } from "@/lib/officer-dates";
import { todayWib } from "@/lib/term-dates";
import { and, eq, isNotNull, ne, or } from "drizzle-orm";
import { getSetting, type createTenantDb } from "@jalajogja/db";

type Tdb = ReturnType<typeof createTenantDb>;
export type DashboardUser = { id: string; role: string; memberId: string | null; betterAuthUserId: string };

/** Setting (group general): penegakan untuk anggota. Staf selalu mengikuti periode. */
export const ACCESS_ENFORCEMENT_KEY = "access_enforcement";

export async function isAccessEnforced(tenantDb: Tdb): Promise<boolean> {
  return (await getSetting(tenantDb, ACCESS_ENFORCEMENT_KEY, "general")) === true;
}

type TermRow = { status: string; start: string; end: string | null };
const inForce = (t: TermRow, now = todayWib()) => t.status === "active" && t.start <= now && (!t.end || t.end >= now);

/** Boleh masuk bila penegakan DINYALAKAN. Dipakai juga untuk daftar terdampak sebelum menyalakannya. */
export async function hasTermAccess({ db: tdb, schema }: Tdb, u: DashboardUser): Promise<boolean> {
  if (u.role === "owner") return true;
  const term = { status: schema.officerTerms.status, start: schema.officerTerms.startDate, end: schema.officerTerms.endDate };
  const officer = await tdb.select(term).from(schema.officers)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
    .where(and(
      eq(schema.officers.isActive, true),
      officerInDates(schema),
      isNotNull(schema.officers.accessRole), // peran melekat pada penugasan periode ini (ADR-0009)
      u.memberId ? or(eq(schema.officers.memberId, u.memberId), eq(schema.officers.userId, u.id)) : eq(schema.officers.userId, u.id),
    ));
  if (officer.some((r) => inForce(r))) return true;
  const staff = await tdb.select({ ...term, isActive: schema.officerStaff.isActive }).from(schema.officerStaff)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officerStaff.termId))
    .where(eq(schema.officerStaff.authUserId, u.betterAuthUserId));
  return staff.some((r) => r.isActive && inForce(r));
}

export async function hasDashboardAccess(tenantDb: Tdb, u: DashboardUser): Promise<boolean> {
  if (u.role === REVOKED_ROLE) return false; // dicabut (ADR-0012), berlaku walau penegakan periode mati
  if (u.role === "owner") return true;
  if (await isAccessEnforced(tenantDb)) return hasTermAccess(tenantDb, u);
  // Staf (anggota atau bukan) selalu mengikuti periode; baris di periode Draf belum dihitung
  const { db: tdb, schema } = tenantDb;
  const [staff] = await tdb.select({ id: schema.officerStaff.id }).from(schema.officerStaff)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officerStaff.termId))
    .where(and(eq(schema.officerStaff.authUserId, u.betterAuthUserId), ne(schema.officerTerms.status, "draft"))).limit(1);
  if (!staff) return true;
  // Pengurus periode aktif tidak terpengaruh baris stafnya
  if (u.memberId) {
    const [officer] = await tdb.select({ id: schema.officers.id }).from(schema.officers)
      .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
      .where(and(eq(schema.officers.memberId, u.memberId), eq(schema.officers.isActive, true), officerInDates(schema),
        isNotNull(schema.officers.accessRole), eq(schema.officerTerms.status, "active"))).limit(1);
    if (officer) return true;
  }
  return hasTermAccess(tenantDb, u);
}

/**
 * Penerima tautan verifikasi PJ yang punya akun dashboard: masih boleh? Diberhentikan sesudah tautan terkirim
 * (akun dihapus, tak lagi boleh masuk, atau jabatannya tak lagi di periode aktif) → tautan mati.
 */
export async function isPjRecipientAllowed(tenantDb: Tdb, userId: string): Promise<boolean> {
  const { db: tdb, schema } = tenantDb;
  const [u] = await tdb.select({
    id: schema.users.id, role: schema.users.role, memberId: schema.users.memberId, betterAuthUserId: schema.users.betterAuthUserId,
  }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!u || !(await hasDashboardAccess(tenantDb, u))) return false;
  if (!u.memberId) return true;
  const rows = await tdb.select({ isActive: schema.officers.isActive, status: schema.officerTerms.status, start: schema.officers.periodStart, end: schema.officers.periodEnd })
    .from(schema.officers).innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
    .where(eq(schema.officers.memberId, u.memberId));
  return !rows.length || rows.some((r) => r.isActive && r.status === "active" && r.start <= todayWib() && (!r.end || r.end >= todayWib()));
}
