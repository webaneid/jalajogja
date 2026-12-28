import Link from "next/link";
import { redirect } from "next/navigation";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { availableExportGroups } from "@/lib/member-export-columns";
import { MemberExportForm } from "@/components/members/export-form";

export default async function ExportAnggotaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/members`);

  const tenantDb = createTenantDb(slug);
  const [modules, labels] = await Promise.all([getEnabledEkosistemModules(tenantDb), getEkosistemModuleLabels(tenantDb)]);
  const groups = availableExportGroups(access.tenant.tenantType === "forum", modules).map((g) => (
    g.sheet === "usaha" || g.sheet === "pesantren" || g.sheet === "profesional"
      ? { ...g, title: resolveEkosistemModuleLabel(g.sheet, labels) }
      : g
  ));

  return (
    <div className="space-y-6 p-6">
      <div>
        <Link href={`/app/${slug}/members`} className="text-sm text-muted-foreground hover:text-foreground">← Data Anggota</Link>
        <h1 className="mt-1 text-2xl font-bold">Export Anggota</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Pilih kolom yang akan diunduh sebagai Excel. Pendaftar yang masih pending tidak ikut.
        </p>
      </div>
      <MemberExportForm slug={slug} groups={groups} />
    </div>
  );
}
