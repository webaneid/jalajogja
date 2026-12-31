import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Can } from "@/components/dashboard/permission-context";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql, ilike } from "drizzle-orm";
import Link from "next/link";
import { Plus } from "lucide-react";

function formatDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

const PAGE_SIZE = 25;

export default async function JurnalPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q, page } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const { db, schema } = createTenantDb(slug);
  const currentPage = Math.max(1, parseInt(page ?? "1"));
  const offset = (currentPage - 1) * PAGE_SIZE;

  const whereClause = q
    ? ilike(schema.transactions.description, `%${q}%`)
    : undefined;

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id:              schema.transactions.id,
        date:            schema.transactions.date,
        description:     schema.transactions.description,
        referenceNumber: schema.transactions.referenceNumber,
        createdAt:       schema.transactions.createdAt,
      })
      .from(schema.transactions)
      .where(whereClause)
      .orderBy(sql`${schema.transactions.date} DESC, ${schema.transactions.createdAt} DESC`)
      .limit(PAGE_SIZE)
      .offset(offset),
    db
      .select({ count: sql<string>`COUNT(*)` })
      .from(schema.transactions)
      .where(whereClause),
  ]);

  const total      = parseInt(String(countResult[0]?.count ?? 0));
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (overrides.q ?? q) sp.set("q", overrides.q ?? q ?? "");
    if (overrides.page) sp.set("page", overrides.page);
    return `/app/${slug}/finance/jurnal?${sp.toString()}`;
  };

  return (
    <ListPage title="Jurnal Akuntansi" description="Semua entri jurnal — otomatis dan manual"
      actions={<Can action="write" module="keuangan">
          <Link
            href={`/app/${slug}/finance/jurnal/new`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Jurnal Manual
          </Link>
        </Can>}>

      {/* Search */}
      <form method="GET" action={`/app/${slug}/finance/jurnal`}>
        <div className="relative max-w-sm">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari keterangan jurnal..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} empty="Belum ada jurnal"
        columns={[
          { key: "description", header: "Keterangan", card: "title", className: "min-w-64", cell: (r) => r.description },
          { key: "date", header: "Tanggal", cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(r.date)}</span> },
          { key: "ref", header: "No. Referensi", cell: (r) => <span className="font-mono text-xs">{r.referenceNumber ?? "—"}</span> },
        ]}
      />

      {/* Info immutable */}
      <p className="text-xs text-muted-foreground italic">
        Jurnal bersifat permanen — tidak bisa diedit atau dihapus. Koreksi dilakukan dengan jurnal koreksi baru.
      </p>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} entri</span>
          <div className="flex gap-2">
            {currentPage > 1 && (
              <Link href={buildUrl({ page: String(currentPage - 1) })} className="rounded border border-border px-3 py-1 hover:bg-muted/40">
                ← Sebelumnya
              </Link>
            )}
            <span className="rounded border border-border px-3 py-1 bg-muted/20">
              {currentPage} / {totalPages}
            </span>
            {currentPage < totalPages && (
              <Link href={buildUrl({ page: String(currentPage + 1) })} className="rounded border border-border px-3 py-1 hover:bg-muted/40">
                Berikutnya →
              </Link>
            )}
          </div>
        </div>
      )}
    </ListPage>
  );
}
