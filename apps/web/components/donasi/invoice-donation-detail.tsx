import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { createTenantDb } from "@jalajogja/db";
import { TransaksiActions } from "@/components/donasi/transaksi-actions";
import { displayPhone } from "@/lib/phone";
import { isSafeExternalUrl } from "@/lib/safe-url";

const rupiah = (n: string | number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(Number(n) || 0);
const STATUS: Record<string, string> = {
  pending: "Belum Dibayar", waiting_verification: "Menunggu Konfirmasi", partial: "Terbayar Sebagian",
  paid: "Terkonfirmasi", cancelled: "Dibatalkan",
};
const METHOD: Record<string, string> = { cash: "Tunai", transfer: "Transfer Bank", qris: "QRIS" };

/** Donasi input pengurus (tagihan `manual`) — dibuka dari Donasi → Transaksi tanpa perlu akses Keuangan. */
export async function InvoiceDonationDetail({ slug, invoiceId }: { slug: string; invoiceId: string }) {
  const { db, schema } = createTenantDb(slug);
  const [invoice] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId)).limit(1);
  if (!invoice || invoice.sourceType !== "manual") notFound();
  const items = await db.select().from(schema.invoiceItems)
    .where(eq(schema.invoiceItems.invoiceId, invoiceId)).orderBy(asc(schema.invoiceItems.sortOrder));
  // Halaman ini hanya untuk tagihan donasi (boleh + biaya sembelih), bukan tagihan lain
  if (!items.some((i) => i.itemType === "donation") || items.some((i) => i.itemType !== "donation" && !(i.itemType === "custom" && i.name.startsWith("Biaya sembelih")))) notFound();
  const [payment] = await db.select().from(schema.payments)
    .where(and(eq(schema.payments.sourceType, "invoice"), eq(schema.payments.sourceId, invoiceId)))
    // Yang menunggu konfirmasi didahulukan, lalu yang terbaru
    .orderBy(sql`(${schema.payments.status} = 'submitted') desc`, desc(schema.payments.createdAt)).limit(1);
  const anonymous = items.some((i) => i.description === "Anonim");

  const rows: [string, string][] = [
    ["Nama", anonymous ? `${invoice.customerName} (anonim di publik)` : invoice.customerName],
    ["Telepon", displayPhone(invoice.customerPhone)],
    ["Email", invoice.customerEmail ?? "—"],
    ...(invoice.notes ? [["Pesan", invoice.notes] as [string, string]] : []),
    ...items.map((i) => [i.name, rupiah(i.total)] as [string, string]),
    ...(invoice.uniqueCode ? [["Kode unik", String(invoice.uniqueCode)] as [string, string]] : []),
    ["Total", rupiah(Number(invoice.total) + (invoice.uniqueCode ?? 0))],
    ...(payment ? [["Nominal pada bukti", rupiah(payment.amount)] as [string, string]] : []),
    ["Metode", payment ? METHOD[payment.method] ?? payment.method : "—"],
    ["Status", STATUS[invoice.status] ?? invoice.status],
  ];
  const open = invoice.status === "waiting_verification" || invoice.status === "pending";

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <Link href={`/app/${slug}/donasi/transaksi`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Transaksi
      </Link>
      <div>
        <p className="font-mono text-xs text-muted-foreground">{invoice.invoiceNumber}</p>
        <h1 className="text-xl font-semibold mt-0.5">{invoice.customerName}</h1>
      </div>
      <div className="rounded-lg border border-border bg-card divide-y divide-border">
        {rows.map(([label, value], i) => (
          <div key={i} className="flex justify-between gap-4 px-4 py-3 text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-right">{value}</span>
          </div>
        ))}
      </div>
      {payment?.proofUrl && isSafeExternalUrl(payment.proofUrl) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={payment.proofUrl} alt="Bukti pembayaran" className="max-h-64 max-w-full rounded-md border border-border object-contain" />
      )}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h2 className="font-medium text-sm">Tindakan</h2>
        {open
          ? <TransaksiActions slug={slug} invoiceId={invoiceId} paymentStatus={payment?.status ?? "cancelled"} />
          : <p className="text-sm text-muted-foreground">{STATUS[invoice.status] ?? invoice.status}.</p>}
      </div>
    </div>
  );
}
