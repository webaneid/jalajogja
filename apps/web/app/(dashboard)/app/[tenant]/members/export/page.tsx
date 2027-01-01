import Link from "next/link";
import { redirect } from "next/navigation";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { availableExportGroups } from "@/lib/member-export-columns";
import { MemberExportForm } from "@/components/members/export-form";
import { membersHref } from "@/lib/members-list-url";
import { PusatFilters } from "@/components/members/pusat-filters";
import { cabangFilter, listCabangOptions, listOrgOptions, resolveOrg } from "@/lib/pusat-org.server";

export default async function ExportAnggotaPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ org?: string; pc?: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/members`);

  const { org = "", pc = "" } = await searchParams;
  const isPusat = access.tenant.tenantType === "pusat";
  const target = await resolveOrg(access.tenant.tenantType, org);
  const cabang = cabangFilter(access.tenant.tenantType, pc);
  const [orgOptions, cabangOptions] = isPusat ? await Promise.all([listOrgOptions(), listCabangOptions()]) : [[], []];
  const tenantDb = createTenantDb(slug);
  const [modules, labels] = await Promise.all([getEnabledEkosistemModules(tenantDb), getEkosistemModuleLabels(tenantDb)]);
  const groups = availableExportGroups((target ?? access.tenant).tenantType === "forum", modules).map((g) => (
    g.sheet === "usaha" || g.sheet === "pesantren" || g.sheet === "profesional"
      ? { ...g, title: resolveEkosistemModuleLabel(g.sheet, labels) }
      : g
  ));

  return (
    <div className="space-y-6 p-6">
      <div>
        <Link href={membersHref(slug, { org: target?.slug, pc: cabang })} className="text-sm text-muted-foreground hover:text-foreground">← Data Anggota</Link>
        <h1 className="mt-1 text-2xl font-bold">Export Anggota</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Pilih kolom yang akan diunduh sebagai Excel. Pendaftar yang masih pending tidak ikut.
        </p>
      </div>
      {isPusat && <PusatFilters path={`/app/${slug}/members/export`} orgs={orgOptions} cabangs={cabangOptions} org={target?.slug ?? ""} pc={cabang} />}
      <MemberExportForm key={`${target?.slug ?? ""}:${cabang}`} slug={slug} org={target?.slug} pc={cabang} groups={groups} />
    </div>
  );
}
