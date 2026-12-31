import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { hasReadAccess } from "@/lib/permissions";
import { DokumenNav } from "@/components/dokumen/dokumen-nav";

export default async function DokumenLayout({
  params,
  children,
}: {
  params: Promise<{ tenant: string }>;
  children: React.ReactNode;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "dokumen")) redirect(`/app/${slug}/dashboard`);

  return (
    <div className="flex flex-col md:flex-row h-full">
      <DokumenNav slug={slug} />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <ReadOnlyNotice module="dokumen" />
        {children}
      </main>
    </div>
  );
}
