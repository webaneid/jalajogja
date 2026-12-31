// Pengiriman produsen yang sudah SELESAI + refund/tahan, dan hutang produsen (BENDAHARA/KETUA). docs/arsitektur-pencairan-produsen.md § 13.
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { resolveProducers } from "@/lib/producer.server";
import { ShipmentRowActions, RepaymentButton } from "@/components/pencairan/admin-payout-client";
import { rupiah, fmtDate } from "@/lib/rupiah";

export default async function PencairanPengirimanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canEdit(access.tenantUser, "keuangan")) return <div className="p-6 text-sm text-muted-foreground">Halaman ini hanya untuk Bendahara/Ketua (akses penuh Keuangan).</div>;

  const tc = createTenantDb(slug);
  const { db, schema: s } = tc;
  const ships = await db.select({
    id: s.invoiceShippingLines.id, producerId: s.invoiceShippingLines.producerId, completedAt: s.invoiceShippingLines.completedAt, source: s.invoiceShippingLines.completionSource,
    holdAt: s.invoiceShippingLines.payoutHoldAt, holdReason: s.invoiceShippingLines.payoutHoldReason, invoiceNumber: s.invoices.invoiceNumber,
  }).from(s.invoiceShippingLines).innerJoin(s.invoices, eq(s.invoices.id, s.invoiceShippingLines.invoiceId))
    .where(and(isNotNull(s.invoiceShippingLines.producerId), isNotNull(s.invoiceShippingLines.completedAt))).orderBy(desc(s.invoiceShippingLines.completedAt)).limit(100);

  const ids = ships.map((x) => x.id);
  const entries = ids.length ? await db.select({ shippingLineId: s.producerLedgerEntries.shippingLineId, amount: s.producerLedgerEntries.amount, status: s.producerLedgerEntries.status })
    .from(s.producerLedgerEntries).where(and(inArray(s.producerLedgerEntries.shippingLineId, ids), inArray(s.producerLedgerEntries.kind, ["sale", "shipping"]))) : [];
  const refunds = ids.length ? await db.select({ sl: sql<string>`${s.producerLedgerEntries.meta}->>'shippingLineId'`, amount: s.producerLedgerEntries.amount })
    .from(s.producerLedgerEntries).where(and(eq(s.producerLedgerEntries.kind, "refund_debt"), sql`${s.producerLedgerEntries.meta}->>'shippingLineId' IN (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`)) : [];

  const agg = new Map<string, { total: number; statuses: Set<string>; refunded: number }>();
  for (const e of entries) {
    const a = agg.get(e.shippingLineId!) ?? { total: 0, statuses: new Set<string>(), refunded: 0 };
    a.total += Number(e.amount); a.statuses.add(e.status); agg.set(e.shippingLineId!, a);
  }
  for (const r of refunds) { const a = agg.get(r.sl); if (a) a.refunded += -Number(r.amount); }

  const debtRows = await db.select({ producerId: s.producerLedgerEntries.producerId, sum: sql<string>`sum(${s.producerLedgerEntries.amount})` }).from(s.producerLedgerEntries)
    .where(and(inArray(s.producerLedgerEntries.kind, ["refund_debt", "adjustment"]), inArray(s.producerLedgerEntries.status, ["available", "reserved"]))).groupBy(s.producerLedgerEntries.producerId);
  const debts = debtRows.map((r) => ({ producerId: r.producerId, debt: Math.max(0, -Number(r.sum)) })).filter((r) => r.debt > 0);

  const pids = [...new Set([...ships.map((x) => x.producerId!), ...debts.map((d) => d.producerId)])];
  const names = await resolveProducers(tc, { id: access.tenant.id, name: access.tenant.name, tenantType: access.tenant.tenantType }, pids);
  const base = `/app/${slug}/toko/pencairan`;

  const state = (sh: typeof ships[number]) => {
    const a = agg.get(sh.id);
    if (sh.holdAt) return { label: "Ditahan", cls: "bg-amber-100 text-amber-800" };
    if (a?.statuses.has("paid")) return { label: "Sudah dicairkan", cls: "bg-emerald-100 text-emerald-800" };
    if (a?.statuses.has("reserved")) return { label: "Dalam pengajuan", cls: "bg-sky-100 text-sky-800" };
    return { label: "Bisa dicairkan", cls: "bg-muted text-foreground" };
  };

  return (
    <div className="space-y-8 p-4 md:p-6">
      <div>
        <Link href={base} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Pencairan produsen</Link>
        <h1 className="mt-2 text-2xl font-bold">Pengiriman, refund & hutang</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Tahan pencairan pengiriman yang bermasalah, bebankan refund ke produsen, dan catat pelunasan hutang.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Hutang produsen</h2>
        <ResponsiveTable
          rows={debts} rowKey={(d) => d.producerId!} empty="Tidak ada produsen yang berhutang."
          columns={[
            { key: "producer", header: "Produsen", card: "title", cell: (d) => <span className="font-medium">{names.get(d.producerId)?.name ?? "Produsen"}</span> },
            { key: "note", header: "Keterangan", cell: () => <span className="text-muted-foreground">Dipotong otomatis dari pencairan berikutnya, atau dilunasi lewat transfer.</span> },
            { key: "debt", header: "Hutang", cell: (d) => <span className="font-semibold tabular-nums text-rose-600">{rupiah(d.debt)}</span> },
            { key: "actions", header: "", card: "actions", cell: (d) => <RepaymentButton slug={slug} producerId={d.producerId} debt={d.debt} producerName={names.get(d.producerId)?.name ?? "Produsen"} /> },
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Pengiriman yang sudah selesai (100 terbaru)</h2>
        <ResponsiveTable
          rows={ships} rowKey={(sh) => sh.id} empty="Belum ada pengiriman produsen yang selesai."
          columns={[
            { key: "order", header: "Pesanan", card: "title", cell: (sh) => (
              <><span className="font-mono text-xs">{sh.invoiceNumber}</span>{sh.holdReason && <span className="mt-0.5 block text-[11px] font-normal text-amber-700">Ditahan: {sh.holdReason}</span>}</>
            ) },
            { key: "producer", header: "Produsen", cell: (sh) => names.get(sh.producerId!)?.name ?? "Produsen" },
            { key: "done", header: "Selesai", cell: (sh) => <span className="text-muted-foreground">{fmtDate(sh.completedAt)} · {sh.source === "buyer" ? "pembeli" : "otomatis"}</span> },
            { key: "share", header: "Hak produsen", cell: (sh) => {
              const a = agg.get(sh.id);
              return <><span className="tabular-nums">{rupiah(a?.total ?? 0)}</span>{(a?.refunded ?? 0) > 0 && <span className="block text-[11px] text-rose-600">refund −{rupiah(a!.refunded)}</span>}</>;
            } },
            { key: "status", header: "Status", cell: (sh) => { const st = state(sh); return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>{st.label}</span>; } },
            { key: "actions", header: "Aksi", card: "actions", cell: (sh) => {
              const a = agg.get(sh.id);
              const locked = !!(a?.statuses.has("reserved") || a?.statuses.has("paid"));
              return <ShipmentRowActions slug={slug} shippingLineId={sh.id} held={!!sh.holdAt} canHold={!locked} remaining={Math.max(0, (a?.total ?? 0) - (a?.refunded ?? 0))} />;
            } },
          ]}
        />
      </section>
    </div>
  );
}
