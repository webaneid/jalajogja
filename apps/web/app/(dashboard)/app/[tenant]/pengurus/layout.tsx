import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { canManageMembership, canManageUsers } from "@/lib/permissions";
import { PengurusNav } from "@/components/pengurus/pengurus-nav";

export default async function PengurusLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <PengurusNav slug={slug} showSettings={canManageMembership(access.tenantUser) || canManageUsers(access.tenantUser)} />
      <main className="flex-1 min-w-0"><ReadOnlyNotice module="pengurus" />{children}</main>
    </div>
  );
}
