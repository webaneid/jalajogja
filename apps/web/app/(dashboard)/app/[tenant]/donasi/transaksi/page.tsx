import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { hasReadAccess } from "@/lib/permissions";
import { Can } from "@/components/dashboard/permission-context";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { desc, and, eq, ilike, sql } from "drizzle-orm";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Plus, ExternalLink, ListOrdered } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

const INV_STATUS: Record<string, { label: string; cls: string }> = {
  pending:              { label: "Belum Dibayar",       cls: "bg-yellow-100 text-yellow-700" },
  waiting_verification: { label: "Menunggu Verifikasi", cls: "bg-blue-100 text-blue-700"    },
  partial:              { label: "Terbayar Sebagian",   cls: "bg-orange-100 text-orange-700" },
  paid:                 { label: "Lunas",               cls: "bg-green-100 text-green-700"  },
  cancelled:            { label: "Dibatalkan",          cls: "bg-zinc-100 text-zinc-500"    },
};

function fmt(n: string | number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(Number(n) || 0);
}
function fmtDate(d: Date) {
  return new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function TransaksiListPage({
  params,
  searchParams,
}: {
  params:       Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { tenant: slug } = await params;
  const { q, status }    = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "donasi")) redirect(`/app/${slug}/dashboard`);

  const { db, schema } = createTenantDb(slug);

  // Satu query — semua invoice yang punya item donasi, admin & front-end bersatu
  const conditions = [eq(schema.invoiceItems.itemType, "donation")];
  if (status && status !== "all") {
    conditions.push(sql`${schema.invoices.status} = ${status}`);
  }
  if (q) {
    conditions.push(
      sql`(${ilike(schema.invoices.customerName, `%${q}%`)} OR ${ilike(schema.invoices.invoiceNumber, `%${q}%`)} OR ${ilike(schema.campaigns.title, `%${q}%`)})`
    );
  }

  const rows = await db
    .select({
      invoiceId:      schema.invoices.id,
      invoiceNumber:  schema.invoices.invoiceNumber,
      sourceType:     schema.invoices.sourceType,
      customerName:   schema.invoices.customerName,
      invoiceStatus:  schema.invoices.status,
      createdAt:      schema.invoices.createdAt,
      donationId:     schema.donations.id,
      donationNumber: schema.donations.donationNumber,
      isAnonymous:    schema.donations.isAnonymous,
      itemName:       schema.invoiceItems.name,
      itemTotal:      schema.invoiceItems.total,
      itemNote:       schema.invoiceItems.description,
      campaignTitle:  schema.campaigns.title,
    })
    .from(schema.invoiceItems)
    .innerJoin(schema.invoices, eq(schema.invoices.id, schema.invoiceItems.invoiceId))
    .leftJoin(
      schema.donations,
      and(
        eq(schema.invoices.sourceType, "donation"),
        eq(schema.donations.id, schema.invoices.sourceId),
      ),
    )
    .leftJoin(schema.campaigns, eq(schema.campaigns.id, schema.invoiceItems.itemId))
    .where(and(...conditions))
    .orderBy(desc(schema.invoices.createdAt))
    .limit(500);

  const statuses = ["all", "pending", "waiting_verification", "paid", "cancelled"];

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    if (overrides.q      ?? q)      sp.set("q",      overrides.q      ?? q ?? "");
    if (overrides.status ?? status) sp.set("status", overrides.status ?? status ?? "");
    return `/app/${slug}/donasi/transaksi?${sp.toString()}`;
  };

  return (
    <ListPage title="Transaksi Donasi" description={`${rows.length} transaksi`}
      actions={<Can action="write" module="donasi">
          <Link href={`/app/${slug}/donasi/transaksi/new`}>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              Input Donasi
            </Button>
          </Link>
        </Can>}>

      {/* Filter status */}
      <div className="flex flex-wrap gap-2">
        {statuses.map((s) => {
          const label = s === "all" ? "Semua" : (INV_STATUS[s]?.label ?? s);
          return (
            <Link
              key={s}
              href={buildUrl({ status: s === "all" ? "" : s })}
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
      <form method="GET" action={`/app/${slug}/donasi/transaksi`}>
        {status && <input type="hidden" name="status" value={status} />}
        <div className="max-w-sm">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Cari donatur, nomor, atau campaign..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => `${r.invoiceId}-${r.itemName}`}
        empty={<><ListOrdered className="mx-auto mb-3 h-8 w-8" />{q || status ? "Tidak ada transaksi yang cocok." : "Belum ada transaksi donasi."}</>}
        columns={[
          { key: "number", header: "Nomor", card: "title", cell: (r) => <span className="whitespace-nowrap font-mono text-xs">{r.donationNumber ?? r.invoiceNumber}</span> },
          { key: "donor", header: "Donatur", cell: (r) => r.isAnonymous || r.itemNote === "Anonim" ? <span className="text-xs italic text-muted-foreground">Anonim</span> : r.customerName },
          { key: "campaign", header: "Campaign / Keterangan", cell: (r) => <span className="text-muted-foreground">{r.campaignTitle ?? r.itemName}</span> },
          { key: "amount", header: "Nominal", cell: (r) => <span className="whitespace-nowrap font-medium tabular-nums">{fmt(r.itemTotal)}</span> },
          { key: "status", header: "Status", cell: (r) => {
            const st = INV_STATUS[r.invoiceStatus] ?? { label: r.invoiceStatus, cls: "bg-zinc-100 text-zinc-500" };
            return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>;
          } },
          { key: "date", header: "Tanggal", cell: (r) => <span className="whitespace-nowrap text-muted-foreground">{fmtDate(r.createdAt)}</span> },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <Link href={r.sourceType === "donation" ? `/app/${slug}/donasi/transaksi/${r.donationId}` : r.sourceType === "manual" ? `/app/${slug}/donasi/transaksi/${r.invoiceId}` : `/app/${slug}/finance/billing/invoice/${r.invoiceId}`}>
              <Button variant="ghost" size="icon" className="h-8 w-8" title="Detail"><ExternalLink className="h-3.5 w-3.5" /></Button>
            </Link>
          ) },
        ]}
      />
    </ListPage>
  );
}
