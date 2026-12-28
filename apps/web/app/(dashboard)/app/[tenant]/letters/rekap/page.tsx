// Rekap surat masuk & keluar per tahun. Hitungannya sama dengan Laporan Tahunan (lib/letter-recap.ts).
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { getSuratScope } from "@/lib/permissions";
import { loadLetterRecap } from "@/lib/letter-recap.server";
import { recapChartHtml } from "@/lib/letter-recap";
import { RecapYearFilter } from "@/components/letters/recap-year-filter";

export default async function RekapSuratPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>; searchParams: Promise<{ tahun?: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  // Rekap mencakup semua surat: hanya untuk yang boleh melihat semuanya
  if (getSuratScope(access.tenantUser) !== "all") redirect(`/app/${slug}/letters/keluar`);

  const tenant = createTenantDb(slug);
  const { db, schema } = tenant;
  const found = await db.selectDistinct({ y: sql<number>`extract(year from ${schema.letters.letterDate})::int` }).from(schema.letters);
  const now = Number(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }).slice(0, 4));
  const years = [...new Set([now, ...found.map((r) => r.y)])].sort((a, b) => b - a);
  const asked = Number((await searchParams).tahun);
  const year = years.includes(asked) ? asked : now;
  const recap = await loadLetterRecap(tenant, `${year}-01-01`, `${year}-12-31`);
  const draftCount = recap.drafts.in + recap.drafts.out;

  const cards: [string, number][] = [
    ["Surat masuk", recap.total.in], ["Surat keluar", recap.total.out],
    ["Di antaranya Data Lama", recap.archived], ["Belum ada dokumen unggahan", recap.withoutFile],
  ];
  const tables = [
    { title: "Per Bulan", head: "Bulan", rows: recap.months.map((m) => ({ name: m.label, in: m.in, out: m.out })) },
    { title: "Per Jenis Surat", head: "Jenis", rows: recap.types },
    { title: "Per Instansi / Orang", head: "Nama", rows: recap.parties },
  ];

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Rekap Surat</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Surat masuk dan keluar menurut tanggal surat. Nota dinas tidak dihitung.</p>
        </div>
        <RecapYearFilter years={years} year={year} />
      </div>

      {draftCount > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {draftCount} surat masih berstatus <strong>Draft</strong> dan belum dihitung. Kalau sudah benar-benar dikirim,
          buka suratnya → Edit → <strong>Kirim Surat</strong>.
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map(([label, n]) => (
          <div key={label} className="rounded-lg border border-border p-4">
            <p className="text-2xl font-semibold">{n}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border p-4" dangerouslySetInnerHTML={{ __html: recapChartHtml(recap, "var(--primary)") }} />

      {tables.map((t) => (
        <section key={t.title}>
          <h2 className="text-sm font-medium mb-2">{t.title}</h2>
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">{t.head}</th>
                  <th className="text-right px-4 py-2 font-medium w-24">Masuk</th>
                  <th className="text-right px-4 py-2 font-medium w-24">Keluar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {t.rows.map((r) => (
                  <tr key={r.name}>
                    <td className="px-4 py-2">{r.name}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{r.in}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{r.out}</td>
                  </tr>
                ))}
                {!t.rows.length && <tr><td colSpan={3} className="px-4 py-4 text-center text-muted-foreground">Belum ada surat.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
