import { ListPage } from "@/components/dashboard/list-page";
import { Can } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getInstallmentPlanListAction } from "../actions";
import { InstallmentPlanListClient } from "@/components/keuangan/billing/installment-plan-list-client";
import { BillingTabs } from "@/components/keuangan/billing/billing-tabs";

export default async function CicilanListPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const result = await getInstallmentPlanListAction(slug);
  const rows = result.success ? result.data : [];

  return (
    <ListPage title="Cicilan" description="Program bayar bertahap terjadwal — saat ini untuk tiket event."
      actions={<Can action="write" module="keuangan">
          <Link
            href={`/app/${slug}/finance/billing/cicilan/new`}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Buat Program
          </Link>
        </Can>}>

      <BillingTabs slug={slug} active="cicilan" />

      <InstallmentPlanListClient slug={slug} rows={rows} />
    </ListPage>
  );
}
