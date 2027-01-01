import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown } from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import { db, reportSubmissions, tenants } from "@jalajogja/db";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { receivedReportsAccess } from "@/lib/pusat-access.server";
import { formatDay } from "@/lib/report-data.server";

export default async function ReceivedTenantReportsPage({ params }: { params: Promise<{ tenant: string; targetSlug: string }> }) {
  const { tenant: slug, targetSlug } = await params;
  await receivedReportsAccess(slug);
  const [org] = await db.select({ id: tenants.id, name: tenants.name }).from(tenants).where(eq(tenants.slug, targetSlug)).limit(1);
  if (!org) notFound();
  const t = reportSubmissions;
  const rows = await db.select({
    id: t.id, year: t.year, periodStart: t.periodStart, periodEnd: t.periodEnd, signers: t.signers, sentBy: t.sentBy, sentAt: t.sentAt,
  }).from(t).where(and(eq(t.tenantId, org.id))).orderBy(desc(t.year));

  return (
    <ListPage title={org.name} description="Laporan tahunan yang sudah dikirim, satu per tahun."
      actions={<Link href={`/app/${slug}/laporan-diterima`} className="text-sm text-muted-foreground hover:underline">← Semua organisasi</Link>}>
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} empty="Belum ada laporan yang dikirim."
        columns={[
          { key: "year", header: "Laporan", card: "title", cell: (r) => <span className="font-medium">Laporan Tahunan {r.year}</span> },
          { key: "period", header: "Periode", cell: (r) => `${formatDay(r.periodStart)} – ${formatDay(r.periodEnd)}` },
          { key: "signers", header: "Ditandatangani", cell: (r) => r.signers.map((s) => s.name).join(" · ") },
          { key: "sent", header: "Dikirim", cell: (r) => `${r.sentAt.toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })} oleh ${r.sentBy}` },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex justify-end">
              <a href={`/api/report-submissions/${r.id}/pdf?slug=${slug}`} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-primary hover:underline">
                <FileDown className="size-4" /> Lihat PDF
              </a>
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
