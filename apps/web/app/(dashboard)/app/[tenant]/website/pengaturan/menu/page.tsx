import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { MenuForm } from "@/components/website/settings/menu-form";
import { parseNavMenu } from "@/lib/nav-menu";

export default async function WebsiteMenuPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access || !hasReadAccess(access.tenantUser, "website")) redirect("/app/login");
  const website = await getSettings(createTenantDb(slug), "website");
  return <MenuForm slug={slug} initial={parseNavMenu(website.nav_menu)} />;
}
