import "server-only";
import { and, eq } from "drizzle-orm";
import { db, members, tenants } from "@jalajogja/db";
import { isTenantMember } from "@/lib/tenant-membership.server";

/** Akun ini anggota aktif tenant tersebut? null = bukan. */
export async function programMember(slug: string, userId: string) {
  const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType, name: tenants.name })
    .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) return null;
  const [member] = await db.select({ id: members.id }).from(members).where(eq(members.betterAuthUserId, userId)).limit(1);
  if (!member || !(await isTenantMember(member.id, tenant))) return null;
  return { tenant, memberId: member.id };
}
