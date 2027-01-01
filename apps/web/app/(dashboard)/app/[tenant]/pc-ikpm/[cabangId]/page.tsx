import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, refIkpmCabang } from "@jalajogja/db";
import { MemberDashboardView } from "@/components/members/member-dashboard-view";
import { isUuid } from "@/lib/activities";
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

  return (
    <MemberDashboardView slug={slug} access={access} cabangId={cabangId} header={
      <div className="space-y-3">
        <Link href={`/app/${slug}/pc-ikpm`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> PC IKPM
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{cabang.nama}</h1>
            <p className="text-sm text-muted-foreground">Ringkasan anggota{cabang.provinsi ? ` · ${[cabang.kota, cabang.provinsi].filter(Boolean).join(", ")}` : ""}</p>
          </div>
          <Link href={`/app/${slug}/members?pc=${cabangId}`} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
            Lihat anggotanya
          </Link>
        </div>
      </div>
    } />
  );
}
