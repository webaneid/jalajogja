// Tabel pesanan SATU-SATUNYA — dipakai menu Pesanan portal produsen dan tab "Pesanan Masuk" di halaman produk tunggal
// (admin + produsen). Edit di sini berlaku ke semuanya. Server component (tanpa state klien); data = ProducerOrderRow
// (tanpa uang, tanpa email). Doc: docs/arsitektur-portal-produsen.md § 19.1 & 19.14.
import Link from "next/link";
import { Eye } from "lucide-react";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { displayPhone } from "@/lib/phone";
import { OrderStatusBadge } from "@/components/producer/order-status-badge";
import type { BatchConfig } from "@/components/orders/create-batch-dialog";
import { PrintProvider, RowCheckbox, HeaderCheckbox, RowPrintButton, BulkPrintBar } from "@/components/orders/print-selection";
import type { ProducerOrderRow } from "@/lib/producer-orders.server";

const fmtDate = (d: Date) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(d);

export function OrdersTable({ rows, viewHref, showMixed, emptyText, print, batch }: {
  rows: ProducerOrderRow[];
  viewHref: (invoiceId: string) => string;
  /** Aktifkan cetak label (satuan + masal). blockMixed: invoice campuran tidak bisa dicetak (menu Pesanan produsen);
   *  di tab produk "campuran" relatif ke satu produk, jadi kelayakan diputuskan server (pesan tampil di popup). */
  print?: { slug: string; blockMixed: boolean };
  /** Aktifkan tindakan masal "Buat Batch" (butuh `print`). Hanya baris berstatus Menunggu + kurir yang dihitung layak. */
  batch?: BatchConfig;
  /** true di menu Pesanan portal (penanda invoice campuran); false di tab produk (arti "campuran" di sana membingungkan). */
  showMixed: boolean;
  emptyText: string;
}) {
  // Alasan baris tak bisa dicetak (null = boleh). Ambil-sendiri tak dikirim kurir; campuran hanya diblokir bila blockMixed.
  const reasonOf = (o: ProducerOrderRow): string | null =>
    o.items.length === 0 ? "Tidak ada barang Anda di pesanan ini"
    : o.deliveryMethod === "pickup" ? "Ambil sendiri — tidak dikirim kurir"
    : print?.blockMixed && o.isMixed ? "Pesanan campuran — ditangani admin"
    : null;
  const printable = rows.filter((o) => !reasonOf(o)).map((o) => o.lineId);
  // Layak batch: lunas (sudah pasti), berstatus Menunggu, kurir; server memeriksa ulang (termasuk campuran/kepemilikan)
  const batchable = rows.filter((o) => !reasonOf(o) && o.status === "pending" && o.deliveryMethod === "courier").map((o) => o.lineId);

  const table = (
    <ResponsiveTable
      rows={rows} rowKey={(o) => o.lineId} empty={emptyText}
      columns={[
        { key: "invoice", card: "title", className: "min-w-40",
          header: <span className="inline-flex items-center gap-2">{print && <HeaderCheckbox ids={printable} />}Invoice</span>,
          cell: (o) => (
            <div className="flex items-start gap-2">
              {print && <RowCheckbox shipmentId={o.lineId} disabled={!!reasonOf(o)} />}
              <div>
                <span className="font-mono text-xs">{o.invoiceNumber}</span>
                {showMixed && o.isMixed && (
                  <span title="Invoice ini juga memuat barang dari penjual lain — ditangani admin, tidak bisa dimasukkan ke batch pengiriman."
                    className="mt-1 block w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Campuran</span>
                )}
              </div>
            </div>
          ) },
        { key: "date", header: "Tgl Pesan", cell: (o) => <span className="whitespace-nowrap">{fmtDate(o.createdAt)}</span> },
        { key: "customer", header: "Pemesan", cell: (o) => (
          <><div className="font-medium">{o.customerName}</div><div className="text-xs text-muted-foreground">{o.customerPhone ? displayPhone(o.customerPhone) : "—"}</div></>
        ) },
        { key: "items", header: "Pesanan", cell: (o) => (
          <ul className="space-y-0.5">
            {o.items.map((it, i) => (
              <li key={i}>{it.name}{it.variantLabel && <span className="block text-xs text-muted-foreground">{it.variantLabel}</span>}</li>
            ))}
          </ul>
        ) },
        { key: "qty", header: "Jml", cell: (o) => <span className="tabular-nums">{o.totalQty}</span> },
        { key: "courier", header: "Kurir", cell: (o) => o.courierLabel },
        { key: "status", header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
        { key: "actions", header: "", card: "actions", cell: (o) => (
          <div className="flex items-center justify-end gap-1">
            <Link href={viewHref(o.invoiceId)} title="Lihat pesanan" aria-label="Lihat pesanan" className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted"><Eye className="h-4 w-4" /></Link>
            {print && <RowPrintButton shipmentId={o.lineId} disabledReason={reasonOf(o) ?? undefined} />}
          </div>
        ) },
      ]}
    />
  );

  return print ? (
    <PrintProvider slug={print.slug} batch={batch} batchableIds={batchable}>
      <div className="space-y-2">
        {/* Layar sempit tidak punya judul kolom: pilih semua ada di sini */}
        {rows.length > 0 && <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground lg:hidden"><HeaderCheckbox ids={printable} />Pilih semua</label>}
        <BulkPrintBar />
        {table}
      </div>
    </PrintProvider>
  ) : table;
}
