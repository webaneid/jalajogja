import { ListPage } from "@/components/dashboard/list-page";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { getMitraApplications, getActiveMitras } from "./actions";
import { MitraAdminClient } from "./mitra-admin-client";

export default async function MitraPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const [applications, mitras] = await Promise.all([
    getMitraApplications(slug),
    getActiveMitras(slug),
  ]);

  const pendingCount = applications.filter(a => a.status === "pending").length;

  return (
    <ListPage title="Mitra Toko" description="Kelola pengajuan dan mitra aktif yang berjualan di toko ini.">
      <MitraAdminClient
        slug={slug}
        applications={applications}
        mitras={mitras}
        pendingCount={pendingCount}
      />
    </ListPage>
  );
}
