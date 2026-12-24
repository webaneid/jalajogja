import { ReadOnlyNotice } from "@/components/dashboard/permission-context";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { hasReadAccess } from "@/lib/permissions";
import { EventNav } from "@/components/event/event-nav";

export default async function EventLayout({
  params,
  children,
}: {
  params: Promise<{ tenant: string }>;
  children: React.ReactNode;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "event")) redirect(`/app/${slug}/dashboard`);

  return (
    <div className="flex flex-col md:flex-row h-full">
      <EventNav slug={slug} />
      <main className="flex-1 overflow-y-auto">
        <ReadOnlyNotice module="event" />
        {children}
      </main>
    </div>
  );
}
