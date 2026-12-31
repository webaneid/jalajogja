import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Can } from "@/components/dashboard/permission-context";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql, ilike } from "drizzle-orm";
import Link from "next/link";
import { Plus } from "lucide-react";

function formatRupiah(amount: number | string) {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n || 0);
}

const STATUS_LABEL: Record<string, string> = {
  draft:     "Draft",
  approved:  "Disetujui",
  paid:      "Dibayar",
  cancelled: "Dibatalkan",
};

const STATUS_COLOR: Record<string, string> = {
  draft:     "bg-zinc-100 text-zinc-600",
  approved:  "bg-indigo-100 text-indigo-700",
  paid:      "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-600",
};

const PURPOSE_LABEL: Record<string, string> = {
  refund:   "Pengembalian",
  expense:  "Beban",
  donation_payout: "Penyaluran Donasi",
  grant:    "Bantuan",
  transfer: "Transfer",
  manual:   "Manual",
};

const PAGE_SIZE = 20;

export default async function PengeluaranPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q, status, page } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const { db, schema } = createTenantDb(slug);
  const currentPage = Math.max(1, parseInt(page ?? "1"));
  const offset = (currentPage - 1) * PAGE_SIZE;

  const conditions = [];
  if (status && status !== "all") {
    conditions.push(sql`${schema.disbursements.status} = ${status}`);
  }
  if (q) {
    conditions.push(ilike(schema.disbursements.recipientName, `%${q}%`));
  }

  const whereClause = conditions.length > 0
    ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`)
    : undefined;

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id:            schema.disbursements.id,
        number:        schema.disbursements.number,
        purposeType:   schema.disbursements.purposeType,
        recipientName: schema.disbursements.recipientName,
        amount:        schema.disbursements.amount,
        status:        schema.disbursements.status,
        createdAt:     schema.disbursements.createdAt,
      })
      .from(schema.disbursements)
      .where(whereClause)
      .orderBy(sql`${schema.disbursements.createdAt} DESC`)
      .limit(PAGE_SIZE)
      .offset(offset),
    db
      .select({ count: sql<string>`COUNT(*)` })
      .from(schema.disbursements)
      .where(whereClause),
  ]);

  const total      = parseInt(String(countResult[0]?.count ?? 0));
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (overrides.q ?? q) sp.set("q", overrides.q ?? q ?? "");
    if (overrides.status ?? status) sp.set("status", overrides.status ?? status ?? "");
    if (overrides.page) sp.set("page", overrides.page);
    return `/app/${slug}/finance/pengeluaran?${sp.toString()}`;
  };

  const statuses = ["all", "draft", "approved", "paid", "cancelled"];

  return (
    <ListPage title="Pengeluaran" description="Semua transaksi uang keluar"
      actions={<Can action="write" module="keuangan">
          <Link
            href={`/app/${slug}/finance/pengeluaran/new`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Catat Pengeluaran
          </Link>
        </Can>}>

      {/* Filter status */}
      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => (
          <Link
            key={s}
            href={buildUrl({ status: s === "all" ? "" : s, page: "1" })}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              (s === "all" && !status) || status === s
                ? "bg-foreground text-background"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {s === "all" ? "Semua" : (STATUS_LABEL[s] ?? s)}
          </Link>
        ))}
      </div>

      {/* Search */}
      <form method="GET" action={`/app/${slug}/finance/pengeluaran`}>
        <div className="relative max-w-sm">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari nama penerima..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {status && <input type="hidden" name="status" value={status} />}
        </div>
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/finance/pengeluaran/${r.id}`} empty="Tidak ada data pengeluaran"
        columns={[
          { key: "number", header: "Nomor", card: "title", cell: (r) => <span className="font-mono text-xs text-primary">{r.number}</span> },
          { key: "recipient", header: "Penerima", cell: (r) => r.recipientName },
          { key: "purpose", header: "Jenis", cell: (r) => <span className="text-muted-foreground">{PURPOSE_LABEL[r.purposeType] ?? r.purposeType}</span> },
          { key: "amount", header: "Jumlah", cell: (r) => <span className="whitespace-nowrap font-medium text-red-600">{formatRupiah(r.amount)}</span> },
          { key: "status", header: "Status", cell: (r) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status] ?? "bg-zinc-100"}`}>{STATUS_LABEL[r.status] ?? r.status}</span> },
        ]}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} data</span>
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
