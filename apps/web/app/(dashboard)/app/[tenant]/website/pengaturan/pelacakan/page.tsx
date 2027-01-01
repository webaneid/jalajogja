import { redirect } from "next/navigation";
import { saveTrackingSettingsAction } from "@/app/(dashboard)/app/[tenant]/settings/actions";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageUsers } from "@/lib/permissions";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { getTrackingConfig } from "@/lib/tracking-settings.server";
import { SitemapUrlsCard } from "@/components/settings/sitemap-urls-card";
import { TrackingSettingsForm } from "@/components/settings/tracking-settings-form";
import { SectionCard } from "@/components/website/settings/section-card";

export default async function WebsiteTrackingPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageUsers(access.tenantUser)) {
    return <p className="text-sm text-muted-foreground">Pelacakan hanya bisa dibuka oleh pemilik atau ketua.</p>;
  }
  const base = await getTenantSeoBase(slug);

  return (
    <div className="space-y-6">
      <SectionCard title="Google Search Console, Analytics, dan Meta Pixel"
        description="Cukup isi ID-nya, tidak perlu menempel script.">
        <TrackingSettingsForm save={saveTrackingSettingsAction.bind(null, slug)} defaults={await getTrackingConfig(createTenantDb(slug))} />
      </SectionCard>
      <SitemapUrlsCard nativeUrl={`${base.baseUrl}/sitemap.xml`} yoastUrl={`${base.baseUrl}/sitemap_index.xml`} />
    </div>
  );
}
