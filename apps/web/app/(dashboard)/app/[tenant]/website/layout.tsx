import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { hasReadAccess } from "@/lib/permissions";
import { WebsiteNav } from "@/components/website/website-nav";

export default async function WebsiteLayout({
  params,
  children,
}: {
  params: Promise<{ tenant: string }>;
  children: React.ReactNode;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect(`/app/login`);
  if (!hasReadAccess(access.tenantUser, "website")) redirect(`/app/${slug}/dashboard`);

  return (
    <div className="flex flex-col md:flex-row h-full">
      <WebsiteNav slug={slug} />
      <main className="flex-1 overflow-y-auto">
        <ReadOnlyNotice module="website" />
        {children}
      </main>
    </div>
  );
}
