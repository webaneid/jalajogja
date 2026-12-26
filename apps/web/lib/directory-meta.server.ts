import "server-only";
import {
  db, tenants, tenantMemberships, createTenantDb,
  memberBusinesses, memberOwnedPesantren, memberProfessionals,
} from "@jalajogja/db";
import { and, eq, inArray } from "drizzle-orm";
import { PUBLIC_DIRECTORY_MEMBER_STATUSES } from "./membership-statuses";
import { getEnabledEkosistemModules } from "./ekosistem-modules.server";
import { publicProfessional } from "@/lib/professional-visibility.server";

/**
 * Data metadata halaman detail direktori — DIBATASI sama seperti badan halaman: tenant aktif, modul aktif,
 * pemilik anggota tenant ini. Tabel-tabel ini global (public schema): query by id saja membocorkan data tenant lain.
 */
async function tenantWithModule(slug: string, module: "usaha" | "pesantren" | "profesional") {
  const [tenant] = await db.select({ id: tenants.id, isActive: tenants.isActive }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!tenant?.isActive) return null;
  return (await getEnabledEkosistemModules(createTenantDb(slug)))[module] ? tenant : null;
}

const memberOf = (memberColumn: typeof memberBusinesses.memberId | typeof memberOwnedPesantren.memberId | typeof memberProfessionals.memberId, tenantId: string) =>
  and(
    eq(tenantMemberships.memberId, memberColumn),
    eq(tenantMemberships.tenantId, tenantId),
    inArray(tenantMemberships.status, [...PUBLIC_DIRECTORY_MEMBER_STATUSES]),
  );

export async function getBusinessMeta(slug: string, id: string) {
  const tenant = await tenantWithModule(slug, "usaha");
  if (!tenant) return null;
  const [row] = await db
    .select({ name: memberBusinesses.name, coverUrl: memberBusinesses.coverUrl, description: memberBusinesses.description })
    .from(memberBusinesses)
    .innerJoin(tenantMemberships, memberOf(memberBusinesses.memberId, tenant.id))
    .where(and(eq(memberBusinesses.id, id), eq(memberBusinesses.isActive, true)))
    .limit(1);
  return row ?? null;
}

export async function getPesantrenMeta(slug: string, id: string) {
  const tenant = await tenantWithModule(slug, "pesantren");
  if (!tenant) return null;
  const [row] = await db
    .select({ name: memberOwnedPesantren.name, coverUrl: memberOwnedPesantren.coverUrl })
    .from(memberOwnedPesantren)
    .innerJoin(tenantMemberships, memberOf(memberOwnedPesantren.memberId, tenant.id))
    .where(eq(memberOwnedPesantren.id, id))
    .limit(1);
  return row ?? null;
}

export async function getProfessionalMeta(slug: string, id: string) {
  const tenant = await tenantWithModule(slug, "profesional");
  if (!tenant) return null;
  const [row] = await db
    .select({
      title: memberProfessionals.title, professionType: memberProfessionals.professionType,
      coverUrl: memberProfessionals.coverUrl, description: memberProfessionals.description,
    })
    .from(memberProfessionals)
    .innerJoin(tenantMemberships, memberOf(memberProfessionals.memberId, tenant.id))
    .where(and(eq(memberProfessionals.id, id), publicProfessional()))
    .limit(1);
  return row ?? null;
}
