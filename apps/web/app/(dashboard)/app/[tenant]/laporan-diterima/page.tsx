import Link from "next/link";
import { Eye } from "lucide-react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, reportSubmissions, tenants } from "@jalajogja/db";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { receivedReportsAccess } from "@/lib/pusat-access.server";

export default async function ReceivedReportsPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  await receivedReportsAccess(slug);
  // Yang wajib melapor hanya cabang dan forum (marhalah tidak)
  const [orgs, sent] = await Promise.all([
    db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name, tenantType: tenants.tenantType }).from(tenants)
      .where(and(eq(tenants.isActive, true), inArray(tenants.tenantType, ["cabang", "forum"]))).orderBy(asc(tenants.name)),
    db.select({ tenantId: reportSubmissions.tenantId, year: reportSubmissions.year }).from(reportSubmissions),
  ]);
  // Januari–Juni yang ditagih laporan tahun lalu
  const [y, m] = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Asia/Jakarta" })
    .format(new Date()).split("-").map(Number) as [number, number];
  const year = m <= 6 ? y - 1 : y;
  const rows = orgs.map((o) => ({ ...o, years: sent.filter((s) => s.tenantId === o.id).map((s) => s.year).sort((a, b) => b - a) }));
  const done = rows.filter((r) => r.years.includes(year)).length;

  return (
    <ListPage title="Laporan Tahunan" description={`Laporan yang dikirim cabang dan forum. Tahun ${year}: ${done} dari ${rows.length} organisasi sudah mengirim.`}>
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/laporan-diterima/${r.slug}`} empty="Belum ada cabang atau forum."
        columns={[
          { key: "name", header: "Organisasi", card: "title", cell: (r) => <span className="font-medium">{r.name}</span> },
          { key: "type", header: "Tipe", cell: (r) => (r.tenantType === "forum" ? "Forum" : "PC IKPM") },
          { key: "current", header: `Laporan ${year}`, cell: (r) => r.years.includes(year)
            ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Sudah</span>
            : <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Belum</span> },
          { key: "years", header: "Diterima", cell: (r) => r.years.join(", ") || "—" },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex justify-end">
              <Link href={`/app/${slug}/laporan-diterima/${r.slug}`} title="Buka" className="text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /></Link>
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
