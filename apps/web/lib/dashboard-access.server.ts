import "server-only";

// Penentu akses dashboard berdasarkan periode (docs/rencana-pengurus-periode.md § 2).
import { and, eq } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";

type Tdb = ReturnType<typeof createTenantDb>;
export type DashboardUser = { role: string; memberId: string | null; betterAuthUserId: string };

/**
 * Staf (tanpa keanggotaan) hanya boleh masuk bila punya baris staf AKTIF di periode aktif. Dihitung dari baris staf,
 * bukan dengan menghapus akun — akun yang sudah membuat surat/jurnal tidak bisa dihapus.
 */
export async function hasDashboardAccess({ db: tdb, schema }: Tdb, u: DashboardUser): Promise<boolean> {
  if (u.role === "owner" || u.memberId) return true;
  const rows = await tdb.select({ isActive: schema.officerStaff.isActive, status: schema.officerTerms.status })
    .from(schema.officerStaff)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officerStaff.termId))
    .where(eq(schema.officerStaff.authUserId, u.betterAuthUserId));
  return !rows.length || rows.some((r) => r.isActive && r.status === "active");
}
