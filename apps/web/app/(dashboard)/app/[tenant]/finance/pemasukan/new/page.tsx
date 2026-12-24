import { canWrite } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PaymentForm } from "@/components/keuangan/payment-form";

export default async function PemasukanNewPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "keuangan")) redirect(`/app/${slug}/dashboard`);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={`/app/${slug}/finance/pemasukan`}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Pemasukan
        </Link>
      </div>

      <div>
        <h1 className="text-xl font-semibold">Catat Pemasukan</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Catat pembayaran dari berbagai sumber: manual, pesanan toko, donasi, atau tiket event.
        </p>
      </div>

      <PaymentForm slug={slug} />
    </div>
  );
}
