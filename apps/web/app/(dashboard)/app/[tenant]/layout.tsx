import { PermissionProvider } from "@/components/dashboard/permission-context";
import { termEndingWarning } from "@/lib/officer-term.server";
import { canManageMembership } from "@/lib/permissions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";
import { getProducerAccessUngated } from "@/lib/producer-access.server";
import { isOwnHost } from "@/lib/is-own-host";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { foregroundFor } from "@/lib/theme-palette";
import { hasReportModule } from "@/lib/activities";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";
import { programBadge } from "@/lib/work-program-flow.server";
import { Sidebar } from "@/components/dashboard/sidebar";
import { UserMenu } from "@/components/dashboard/user-menu";
import { MobileSidebar } from "@/components/dashboard/mobile-sidebar";
import { AnnouncementBell, AnnouncementProvider } from "@/components/announcements/announcement-center";

export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  // Layer 2 auth: verifikasi session nyata + akses tenant
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect(`/app/login?redirect=/app/${slug}/dashboard`);
  }

  const access = await getTenantAccess(slug);
  if (!access) {
    // Bukan pengurus tenant INI. Hormati tenant yang dituju (mis. forbis.id/admin): produsen di tenant ini → langsung
    // ke portalnya (tanpa lompatan, juga jalan di custom domain); selain itu /dashboard-redirect memilih konteks dengan
    // membawa tenant yang dituju — BUKAN menebak tenant pengurus pertama. Doc: docs/arsitektur-portal-produsen.md § 16.
    if (await getProducerAccessUngated(slug)) redirect(`/app/${slug}/portal-produsen`);
    redirect(`/dashboard-redirect?tenant=${encodeURIComponent(slug)}`);
  }

  const { tenant, tenantUser } = access;
  const termWarning = canManageMembership(tenantUser) ? await termEndingWarning(createTenantDb(slug)) : null;
  const isPusatTenant = tenant.tenantType === "pusat";
  const hasReport = hasReportModule(tenant.tenantType);
  const scope = await programScope(createTenantDb(slug), tenantUser);
  const hasPrograms = hasProgramAccess(scope);
  const programCount = hasPrograms ? await programBadge(createTenantDb(slug), scope) : 0;

  // Admin-on-Custom-Domain: diakses lewat /admin/* di custom domain tenant sendiri (bukan
  // jalakarta.com) → dashboard WAJIB tenant-branded (Prinsip #2, docs/arsitektur-domain.md § 1).
  // Host header tidak berubah oleh rewrite middleware, jadi ini deteksi yang reliable.
  const hdrs = await headers();
  const isCustomDomainAdmin = !isOwnHost(hdrs.get("host") ?? "");

  let brandLogoUrl: string | null      = null;
  let brandPrimaryColor: string | null = null;
  if (isCustomDomainAdmin) {
    const tenantClient = createTenantDb(slug);
    const [generalSettings, displaySettings] = await Promise.all([
      getSettings(tenantClient, "general"),
      getSettings(tenantClient, "display"),
    ]);
    brandLogoUrl      = (generalSettings.logo_url     as string | undefined) ?? null;
    brandPrimaryColor = (displaySettings.primary_color as string | undefined) ?? null;
  }

  return (
    <AnnouncementProvider slug={slug} baseUrl={`/app/${slug}`} dashboard>
    <div className={`flex h-screen overflow-hidden bg-background ${isCustomDomainAdmin ? "tenant-admin-branded" : ""}`}>
      {brandPrimaryColor && (
        // eslint-disable-next-line react/no-danger
        <style dangerouslySetInnerHTML={{ __html:
          `.tenant-admin-branded { --primary: ${brandPrimaryColor}; --primary-foreground: ${foregroundFor(brandPrimaryColor)}; }`
        }} />
      )}

      {/* Sidebar desktop — hidden di mobile */}
      <div className="hidden md:flex">
        <Sidebar
          slug={slug}
          orgName={tenant.name}
          tenantUser={tenantUser}
          logoUrl={isCustomDomainAdmin ? brandLogoUrl : null}
          showPlatformFooter={!isCustomDomainAdmin}
          isPusatTenant={isPusatTenant}
          hasReport={hasReport}
          hasPrograms={hasPrograms}
          programCount={programCount}
        />
      </div>

      {/* Konten utama */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between
                           border-b bg-card px-4 md:px-6">
          {/* Hamburger mobile */}
          <MobileSidebar
            slug={slug}
            orgName={tenant.name}
            tenantUser={tenantUser}
            logoUrl={isCustomDomainAdmin ? brandLogoUrl : null}
            showPlatformFooter={!isCustomDomainAdmin}
            isPusatTenant={isPusatTenant}
          hasReport={hasReport}
            hasPrograms={hasPrograms}
            programCount={programCount}
          />

          {/* Nama org — hanya muncul di mobile */}
          <span className="text-sm font-semibold md:hidden">{tenant.name}</span>

          {/* User menu */}
          <div className="ml-auto flex items-center gap-2">
            <AnnouncementBell iconClassName="h-5 w-5" />
            <UserMenu
              name={session.user.name}
              email={session.user.email}
              role={tenantUser.role}
            />
          </div>
        </header>

        {/* Area konten scroll */}
        <main className="flex-1 overflow-y-auto">
          {termWarning && (
            <Link href={`/app/${slug}/pengurus/periode`} className="block border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 md:px-6">
              {termWarning}
            </Link>
          )}
          <PermissionProvider user={{ role: tenantUser.role, customRole: tenantUser.customRole, readOnly: tenantUser.readOnly }}>
            {children}
          </PermissionProvider>
        </main>
      </div>
    </div>
    </AnnouncementProvider>
  );
}
