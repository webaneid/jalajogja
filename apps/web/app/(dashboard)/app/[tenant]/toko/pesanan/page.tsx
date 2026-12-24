import { Can } from "@/components/dashboard/permission-context";
import { PrintLabelsButton } from "@/components/orders/print-label-dialog";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql, ilike, eq, desc, or, and, inArray } from "drizzle-orm";
import Link from "next/link";
import { Plus } from "lucide-react";

function fmt(n: number | string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(Number(n) || 0);
}
function fmtDate(d: Date) {
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

const INV_STATUS: Record<string, { label: string; cls: string }> = {
  pending:              { label: "Belum Dibayar",       cls: "bg-yellow-100 text-yellow-700" },
  waiting_verification: { label: "Menunggu Verifikasi", cls: "bg-blue-100 text-blue-700"    },
  partial:              { label: "Terbayar Sebagian",   cls: "bg-orange-100 text-orange-700" },
  paid:                 { label: "Lunas",               cls: "bg-green-100 text-green-700"  },
  cancelled:            { label: "Dibatalkan",          cls: "bg-zinc-100 text-zinc-500"    },
};

const PAGE_SIZE = 25;

export default async function PesananPage({
  params,
  searchParams,
}: {
  params:       Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q, status, page } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const { db, schema } = createTenantDb(slug);
  const currentPage = Math.max(1, parseInt(page ?? "1"));
  const offset      = (currentPage - 1) * PAGE_SIZE;

  // ── Temukan invoice ID yang relevan (punya shipping line tenant) ────────────
  // Ini untuk membatasi cart invoices hanya yang ada produk fisik (bukan pure donasi/tiket)
  const cartInvoiceIds = await db
    .selectDistinct({ id: schema.invoiceShippingLines.invoiceId })
    .from(schema.invoiceShippingLines)
    .where(eq(schema.invoiceShippingLines.sellerType, "tenant"));

  const cartIds = cartInvoiceIds.map((r) => r.id);

  // ── Bangun kondisi filter ───────────────────────────────────────────────────
  // Pesanan = invoice sourceType='order' (admin) ATAU cart dengan shipping tenant
  const sourceFilter = cartIds.length > 0
    ? or(
        eq(schema.invoices.sourceType, "order"),
        inArray(schema.invoices.id, cartIds),
      )
    : eq(schema.invoices.sourceType, "order");

  const conditions = [sourceFilter!];
  if (status && status !== "all") {
    conditions.push(sql`${schema.invoices.status} = ${status}`);
  }
  if (q) {
    conditions.push(
      sql`(${ilike(schema.invoices.customerName, `%${q}%`)} OR ${ilike(schema.invoices.invoiceNumber, `%${q}%`)})`
    );
  }
  const whereClause = and(...conditions);

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id:            schema.invoices.id,
        invoiceNumber: schema.invoices.invoiceNumber,
        sourceType:    schema.invoices.sourceType,
        sourceId:      schema.invoices.sourceId,
        customerName:  schema.invoices.customerName,
        status:        schema.invoices.status,
        createdAt:     schema.invoices.createdAt,
      })
      .from(schema.invoices)
      .where(whereClause)
      .orderBy(desc(schema.invoices.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db
      .select({ count: sql<string>`COUNT(*)` })
      .from(schema.invoices)
      .where(whereClause),
  ]);

  const total      = parseInt(String(countResult[0]?.count ?? 0));
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // ── Nominal pesanan yang benar-benar scoped ke toko (produk + ongkir) ──────
  // JANGAN pernah pakai invoices.total di sini — satu invoice bisa campur produk
  // dengan tiket event/donasi (cart universal), invoices.total mencakup semuanya.
  // Hitung ulang: SUM(invoice_items.total) khusus itemType='product' + SUM ongkir.
  const rowIds = rows.map((r) => r.id);
  const [productSums, shippingSums] = rowIds.length > 0
    ? await Promise.all([
        db
          .select({
            invoiceId: schema.invoiceItems.invoiceId,
            sum: sql<string>`coalesce(sum(${schema.invoiceItems.total}), 0)`,
          })
          .from(schema.invoiceItems)
          .where(and(
            inArray(schema.invoiceItems.invoiceId, rowIds),
            eq(schema.invoiceItems.itemType, "product"),
          ))
          .groupBy(schema.invoiceItems.invoiceId),
        db
          .select({
            invoiceId: schema.invoiceShippingLines.invoiceId,
            sum: sql<string>`coalesce(sum(${schema.invoiceShippingLines.cost}), 0)`,
          })
          .from(schema.invoiceShippingLines)
          .where(inArray(schema.invoiceShippingLines.invoiceId, rowIds))
          .groupBy(schema.invoiceShippingLines.invoiceId),
      ])
    : [[], []];

  // Pengiriman (kurir) tiap invoice di halaman ini — cetak label per PENGIRIMAN (ADR-0005; satu invoice bisa punya beberapa)
  const courierLines = rowIds.length
    ? await db.select({ id: schema.invoiceShippingLines.id, invoiceId: schema.invoiceShippingLines.invoiceId })
        .from(schema.invoiceShippingLines)
        .where(and(inArray(schema.invoiceShippingLines.invoiceId, rowIds), eq(schema.invoiceShippingLines.sellerType, "tenant"), eq(schema.invoiceShippingLines.deliveryMethod, "courier")))
    : [];
  const lineIdsOf = new Map<string, string[]>();
  for (const l of courierLines) lineIdsOf.set(l.invoiceId, [...(lineIdsOf.get(l.invoiceId) ?? []), l.id]);

  const productAmountMap  = new Map(productSums.map((r) => [r.invoiceId, parseFloat(r.sum)]));
  const shippingAmountMap = new Map(shippingSums.map((r) => [r.invoiceId, parseFloat(r.sum)]));

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (overrides.q      ?? q)      sp.set("q",      overrides.q      ?? q ?? "");
    if (overrides.status ?? status) sp.set("status", overrides.status ?? status ?? "");
    if (overrides.page)             sp.set("page",   overrides.page);
    return `/app/${slug}/toko/pesanan?${sp.toString()}`;
  };

  const statuses = ["all", "pending", "waiting_verification", "partial", "paid", "cancelled"];

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Pesanan</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{total} pesanan</p>
        </div>
        <Can action="write" module="toko">
          <Link
            href={`/app/${slug}/toko/pesanan/new`}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Buat Pesanan
          </Link>
        </Can>
      </div>

      {/* Filter status */}
      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => {
          const label = s === "all" ? "Semua" : (INV_STATUS[s]?.label ?? s);
          return (
            <Link
              key={s}
              href={buildUrl({ status: s === "all" ? "" : s, page: "1" })}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                (s === "all" && !status) || status === s
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      {/* Search */}
      <form method="GET" action={`/app/${slug}/toko/pesanan`}>
        {status && <input type="hidden" name="status" value={status} />}
        <div className="max-w-sm">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari nama pelanggan atau nomor invoice..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </form>

      {/* Tabel */}
      <div className="rounded-lg border border-border overflow-x-auto">
        <table className="w-full text-sm min-w-[600px]">
          <thead className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Nomor Invoice</th>
              <th className="px-4 py-3 text-left font-medium">Pelanggan</th>
              <th className="px-4 py-3 text-left font-medium hidden md:table-cell">Tanggal</th>
              <th className="px-4 py-3 text-right font-medium">Total Produk</th>
              <th className="px-4 py-3 text-center font-medium">Status</th>
              <th className="px-2 py-3 text-right font-medium">Label</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  {q || status ? "Tidak ada pesanan yang cocok." : "Belum ada pesanan."}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const st = INV_STATUS[row.status] ?? { label: row.status, cls: "bg-zinc-100 text-zinc-500" };
                const detailHref = `/app/${slug}/toko/pesanan/invoice/${row.id}`;
                const orderAmount = (productAmountMap.get(row.id) ?? 0) + (shippingAmountMap.get(row.id) ?? 0);
                return (
                  <tr key={row.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={detailHref} className="font-mono text-xs text-primary hover:underline">
                        {row.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={detailHref} className="hover:underline">
                        {row.customerName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {fmtDate(row.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {fmt(orderAmount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right">
                      <PrintLabelsButton slug={slug} shipmentIds={lineIdsOf.get(row.id) ?? []} iconOnly disabled={row.status !== "paid" || !(lineIdsOf.get(row.id)?.length)}
                        title={row.status !== "paid" ? "Label hanya untuk pesanan yang sudah lunas" : (lineIdsOf.get(row.id)?.length ? "Cetak label" : "Tidak ada pengiriman kurir")} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} pesanan</span>
          <div className="flex gap-2">
            {currentPage > 1 && (
              <Link href={buildUrl({ page: String(currentPage - 1) })} className="rounded border border-border px-3 py-1 hover:bg-muted/40">← Sebelumnya</Link>
            )}
            <span className="rounded border border-border px-3 py-1 bg-muted/20">{currentPage} / {totalPages}</span>
            {currentPage < totalPages && (
              <Link href={buildUrl({ page: String(currentPage + 1) })} className="rounded border border-border px-3 py-1 hover:bg-muted/40">Berikutnya →</Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
