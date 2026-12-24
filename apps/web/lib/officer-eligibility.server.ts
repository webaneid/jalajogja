import "server-only";

// Syarat jadi pengurus / diberi akses dashboard (ditentukan user 2026-12-24):
// forum = punya nomor anggota forum di tenant ini; selain itu = punya nomor anggota IKPM.
import { and, eq, isNotNull } from "drizzle-orm";
import { db, members, tenantMemberships } from "@jalajogja/db";

type Tenant = { id: string; tenantType: string };

export const OFFICER_NOT_ELIGIBLE_MESSAGE =
  "Belum bisa dijadikan pengurus: anggota ini belum punya nomor keanggotaan.";

async function query(tenant: Tenant, memberId?: string): Promise<string[]> {
  const rows = await db
    .select({ id: members.id })
    .from(tenantMemberships)
    .innerJoin(members, eq(members.id, tenantMemberships.memberId))
    .where(and(
      eq(tenantMemberships.tenantId, tenant.id),
      isNotNull(tenant.tenantType === "forum" ? tenantMemberships.membershipNumber : members.memberNumber),
      memberId ? eq(members.id, memberId) : undefined,
    ));
  return rows.map((r) => r.id);
}

export async function getOfficerEligibleIds(tenant: Tenant): Promise<Set<string>> {
  return new Set(await query(tenant));
}

export async function isOfficerEligible(tenant: Tenant, memberId: string): Promise<boolean> {
  return (await query(tenant, memberId)).length > 0;
}
