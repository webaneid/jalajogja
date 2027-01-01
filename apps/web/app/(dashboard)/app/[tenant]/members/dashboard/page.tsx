import { redirect } from "next/navigation";
import { MemberDashboardView } from "@/components/members/member-dashboard-view";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";

export default async function AnggotaDashboardPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  return (
    <MemberDashboardView slug={slug} access={access} header={
      <div>
        <h1 className="text-2xl font-bold">Dashboard Anggota</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Ringkasan anggota {access.tenant.name}</p>
      </div>
    } />
  );
}
