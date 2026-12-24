import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { hasReadAccess } from "@/lib/permissions";
import { DonasiNav } from "@/components/donasi/donasi-nav";

export default async function DonasiLayout({
  params,
  children,
}: {
  params: Promise<{ tenant: string }>;
  children: React.ReactNode;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "donasi")) redirect(`/app/${slug}/dashboard`);

  return (
    <div className="flex flex-col md:flex-row h-full">
      <DonasiNav slug={slug} />
      <main className="flex-1 overflow-y-auto">
        <ReadOnlyNotice module="donasi" />
        {children}
      </main>
    </div>
  );
}
