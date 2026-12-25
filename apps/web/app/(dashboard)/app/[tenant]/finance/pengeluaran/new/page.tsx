import { canWrite } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { createTenantDb } from "@jalajogja/db";
import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { DisbursementForm } from "@/components/keuangan/disbursement-form";

export default async function PengeluaranNewPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "keuangan")) redirect(`/app/${slug}/dashboard`);

  // Campaign untuk "Penyaluran Donasi" + berapa yang sudah terkumpul dan disalurkan
  const { db, schema } = createTenantDb(slug);
  const [campaigns, payouts] = await Promise.all([
    db.select({ id: schema.campaigns.id, title: schema.campaigns.title, collected: schema.campaigns.collectedAmount })
      .from(schema.campaigns).orderBy(schema.campaigns.title),
    db.select({ id: schema.disbursements.purposeId, total: sql<string>`coalesce(sum(${schema.disbursements.amount}), 0)` })
      .from(schema.disbursements)
      .where(and(eq(schema.disbursements.purposeType, "donation_payout"), eq(schema.disbursements.status, "paid")))
      .groupBy(schema.disbursements.purposeId),
  ]);
  const paid = new Map(payouts.map((p) => [p.id, Number(p.total)]));
  const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
  const campaignOptions = campaigns.map((c) => ({
    value: c.id,
    label: `${c.title} — terkumpul ${rupiah(Number(c.collected ?? 0))}, disalurkan ${rupiah(paid.get(c.id) ?? 0)}`,
  }));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/app/${slug}/finance/pengeluaran`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Pengeluaran
        </Link>
      </div>

      <div>
        <h1 className="text-xl font-semibold">Ajukan Pengeluaran</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Pengajuan pengeluaran perlu disetujui bendahara sebelum bisa dicairkan.
        </p>
      </div>

      <DisbursementForm slug={slug} campaigns={campaignOptions} />
    </div>
  );
}
