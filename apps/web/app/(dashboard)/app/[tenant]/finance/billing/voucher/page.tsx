import { ListPage } from "@/components/dashboard/list-page";
import { Can } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getVoucherListAction } from "../actions";
import { VoucherListClient } from "@/components/keuangan/billing/voucher-list-client";
import { BillingTabs } from "@/components/keuangan/billing/billing-tabs";

export default async function VoucherListPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const result = await getVoucherListAction(slug);
  const rows = result.success ? result.data : [];

  return (
    <ListPage title="Voucher" description="Kode diskon untuk produk, tiket event, atau donasi/qurban — dipotong per item, bukan invoice."
      actions={<Can action="write" module="keuangan">
          <Link
            href={`/app/${slug}/finance/billing/voucher/new`}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Buat Voucher
          </Link>
        </Can>}>

      <BillingTabs slug={slug} active="voucher" />

      <VoucherListClient slug={slug} rows={rows} />
    </ListPage>
  );
}
