import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { createTenantDb, db, refIkpmCabang } from "@jalajogja/db";
import { StatistikSections } from "@/components/statistik/statistik-sections";
import { isUuid } from "@/lib/activities";
import { getEkosistemModuleLabels, getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";
import { computeMemberStatistics } from "@/lib/member-statistics.server";
import { hasReadAccess } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";

// Statistik anggota satu PC IKPM, dihitung saat dibuka (khusus IKPM Pusat)
export default async function CabangStatisticsPage({ params }: { params: Promise<{ tenant: string; cabangId: string }> }) {
  const { tenant: slug, cabangId } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (access.tenant.tenantType !== "pusat" || !hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);
  if (!isUuid(cabangId)) notFound();
  const [cabang] = await db.select({ nama: refIkpmCabang.nama, kota: refIkpmCabang.kota, provinsi: refIkpmCabang.provinsi })
    .from(refIkpmCabang).where(eq(refIkpmCabang.id, cabangId)).limit(1);
  if (!cabang) notFound();

  const tenantDb = createTenantDb(slug);
  const [modules, labels, data] = await Promise.all([
    getEnabledEkosistemModules(tenantDb), getEkosistemModuleLabels(tenantDb),
    computeMemberStatistics(access.tenant.id, cabangId),
  ]);

  return (
    <div className="space-y-6 p-6">
      <Link href={`/app/${slug}/pc-ikpm`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} /> PC IKPM
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{cabang.nama}</h1>
          <p className="text-sm text-muted-foreground">{[cabang.kota, cabang.provinsi].filter(Boolean).join(", ")}</p>
        </div>
        <Link href={`/app/${slug}/members?pc=${cabangId}`} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
          Lihat anggotanya
        </Link>
      </div>
      <div className="space-y-12">
        <StatistikSections data={data} enabledModules={modules} moduleLabels={labels} />
      </div>
    </div>
  );
}
