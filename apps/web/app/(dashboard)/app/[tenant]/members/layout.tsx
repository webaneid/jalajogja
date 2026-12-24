import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { getPendingMembers } from "@/lib/member-pending.server";
import { AnggotaNav } from "@/components/members/anggota-nav";

export default async function AnggotaLayout({
  params,
  children,
}: {
  params: Promise<{ tenant: string }>;
  children: React.ReactNode;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);

  const pending = await getPendingMembers(access.tenant.id, access.tenant.tenantType, slug);

  return (
    <div className="flex flex-col md:flex-row h-full">
      <AnggotaNav slug={slug} pendingCount={pending.length} />
      <main className="flex-1 overflow-y-auto">
        <ReadOnlyNotice module="anggota" />
        {children}
      </main>
    </div>
  );
}
