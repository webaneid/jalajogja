import Link from "next/link";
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
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Laporan Tahunan</h1>
          <p className="text-sm text-muted-foreground mt-1">Satu laporan untuk tiap tahun, mengikuti format Pimpinan Pusat IKPM Gontor.</p>
        </div>
        {editable && <CreateReportForm slug={slug} defaultYear={taken.includes(thisYear) ? thisYear + 1 : thisYear} />}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
          Belum ada laporan. Tekan <b>Buat Laporan</b> untuk mulai.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/app/${slug}/laporan/${r.id}`} className="block rounded-lg border border-border p-4 hover:bg-accent">
                <p className="text-3xl font-bold">{r.year}</p>
                <p className="mt-1 text-sm text-muted-foreground">{formatDay(r.periodStart)} – {formatDay(r.periodEnd)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
