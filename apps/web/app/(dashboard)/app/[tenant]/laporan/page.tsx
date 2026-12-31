import Link from "next/link";
import { Eye } from "lucide-react";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { desc } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { reportPageAccess } from "@/lib/report-access.server";
import { formatDay } from "@/lib/report-data.server";
import { CreateReportForm } from "@/components/reports/create-report-form";

export default async function LaporanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const { editable } = await reportPageAccess(slug);
  const { db, schema } = createTenantDb(slug);
  const rows = await db.select().from(schema.annualReports).orderBy(desc(schema.annualReports.year));
  const thisYear = Number(new Intl.DateTimeFormat("en-CA", { year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date()));
  const taken = rows.map((r) => r.year);

  return (
    <ListPage title="Laporan Tahunan" description="Satu laporan untuk tiap tahun, mengikuti format Pimpinan Pusat IKPM Gontor."
      actions={editable && <CreateReportForm slug={slug} defaultYear={taken.includes(thisYear) ? thisYear + 1 : thisYear} />}>
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/laporan/${r.id}`}
        empty={<>Belum ada laporan. Tekan <b>Buat Laporan</b> untuk mulai.</>}
        columns={[
          { key: "year", header: "Laporan", card: "title", cell: (r) => <span className="font-medium">Laporan Tahunan {r.year}</span> },
          { key: "period", header: "Periode", cell: (r) => `${formatDay(r.periodStart)} – ${formatDay(r.periodEnd)}` },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex justify-end">
              <Link href={`/app/${slug}/laporan/${r.id}`} title="Buka" className="text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /></Link>
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
