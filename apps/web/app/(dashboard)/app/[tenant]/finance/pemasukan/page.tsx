import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { Can } from "@/components/dashboard/permission-context";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql, ilike, or } from "drizzle-orm";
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
  pending:   "Menunggu",
  submitted: "Perlu Konfirmasi",
  paid:      "Lunas",
  rejected:  "Ditolak",
  cancelled: "Dibatalkan",
  refunded:  "Dikembalikan",
};

const STATUS_COLOR: Record<string, string> = {
  pending:   "bg-yellow-100 text-yellow-700",
  submitted: "bg-blue-100 text-blue-700",
  paid:      "bg-green-100 text-green-700",
  rejected:  "bg-red-100 text-red-700",
  cancelled: "bg-zinc-100 text-zinc-500",
  refunded:  "bg-purple-100 text-purple-700",
};

const METHOD_LABEL: Record<string, string> = {
  cash:    "Tunai",
  transfer: "Transfer",
  qris:    "QRIS",
  midtrans: "Midtrans",
  xendit:  "Xendit",
  ipaymu:  "iPaymu",
};

const PAGE_SIZE = 20;

export default async function PemasukanPage({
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

  // Build where conditions
  const conditions = [];
  if (status && status !== "all") {
    conditions.push(sql`${schema.payments.status} = ${status}`);
  } else {
    // Default ("Semua") sembunyikan ditolak/dibatalkan — dua-duanya bukan pemasukan sama
    // sekali (tidak pernah masuk jurnal), tampilkan campur dengan yang lunas/menunggu di
    // tampilan default membingungkan admin. Tetap bisa dicari eksplisit via filter status.
    conditions.push(sql`${schema.payments.status} NOT IN ('rejected', 'cancelled')`);
  }
  if (q) {
    conditions.push(
      or(
        ilike(schema.payments.payerName, `%${q}%`),
        ilike(schema.payments.number, `%${q}%`)
      )
    );
  }

  const whereClause = conditions.length > 0
    ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`)
    : undefined;

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id:        schema.payments.id,
        number:    schema.payments.number,
        payerName: schema.payments.payerName,
        amount:    schema.payments.amount,
        method:    schema.payments.method,
        status:    schema.payments.status,
        sourceType: schema.payments.sourceType,
        createdAt: schema.payments.createdAt,
      })
      .from(schema.payments)
      .where(whereClause)
      .orderBy(sql`${schema.payments.createdAt} DESC`)
      .limit(PAGE_SIZE)
      .offset(offset),
    db
      .select({ count: sql<string>`COUNT(*)` })
      .from(schema.payments)
      .where(whereClause),
  ]);

  const total = parseInt(String(countResult[0]?.count ?? 0));
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (overrides.q ?? q) sp.set("q", overrides.q ?? q ?? "");
    if (overrides.status ?? status) sp.set("status", overrides.status ?? status ?? "");
    if (overrides.page) sp.set("page", overrides.page);
    return `/app/${slug}/finance/pemasukan?${sp.toString()}`;
  };

  const statuses = ["all", "submitted", "paid", "pending", "rejected", "cancelled"];

  return (
    <ListPage title="Pemasukan" description="Semua transaksi uang masuk"
      actions={<Can action="write" module="keuangan">
          <Link
            href={`/app/${slug}/finance/pemasukan/new`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Catat Pemasukan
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
      <form method="GET" action={`/app/${slug}/finance/pemasukan`}>
        <div className="relative max-w-sm">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari nama atau nomor..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {status && <input type="hidden" name="status" value={status} />}
        </div>
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/finance/pemasukan/${r.id}`} empty="Tidak ada data pemasukan"
        columns={[
          { key: "number", header: "Nomor", card: "title", cell: (r) => <span className="font-mono text-xs text-primary">{r.number}</span> },
          { key: "payer", header: "Nama Pembayar", cell: (r) => r.payerName ?? "—" },
          { key: "source", header: "Sumber", cell: (r) => <span className="capitalize text-muted-foreground">{r.sourceType}</span> },
          { key: "method", header: "Metode", cell: (r) => <span className="text-muted-foreground">{METHOD_LABEL[r.method] ?? r.method}</span> },
          { key: "amount", header: "Jumlah", cell: (r) => <span className={`whitespace-nowrap font-medium ${r.status === "rejected" || r.status === "cancelled" ? "text-muted-foreground line-through" : "text-green-600"}`}>{formatRupiah(r.amount)}</span> },
          { key: "status", header: "Status", cell: (r) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status] ?? "bg-zinc-100 text-zinc-600"}`}>{STATUS_LABEL[r.status] ?? r.status}</span> },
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
