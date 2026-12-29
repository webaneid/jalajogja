import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, canManageUsers } from "@/lib/permissions";
import { SectionTabs } from "@/components/members/section-tabs";

export default async function PengaturanPengurusLayout({ params, children }: { params: Promise<{ tenant: string }>; children: React.ReactNode }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  const base = `/app/${slug}/pengurus/pengaturan`;
  return (
    <>
      <SectionTabs tabs={[
        ...(canManageMembership(access.tenantUser) ? [{ label: "Masa Kepengurusan", href: base }] : []),
        ...(canManageUsers(access.tenantUser) ? [{ label: "Role Kustom", href: `${base}/role` }] : []),
      ]} />
      {children}
    </>
  );
}
