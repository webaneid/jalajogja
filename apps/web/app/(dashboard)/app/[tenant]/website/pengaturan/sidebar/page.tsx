import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { createTenantDb } from "@jalajogja/db";
import { fetchWidgetArea, type SidebarSection } from "@/lib/widget-areas";
import { WidgetAreaBuilder } from "@/components/website/widget-area-builder";
import { SectionCard } from "@/components/website/settings/section-card";
import { saveWidgetAreaAction } from "@/app/(dashboard)/app/[tenant]/website/actions";

export default async function WebsiteSidebarPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access || !hasReadAccess(access.tenantUser, "website")) redirect("/app/login");
  const tenantClient = createTenantDb(slug);
  const { db, schema } = tenantClient;
  const [sections, categories, tags] = await Promise.all([
    fetchWidgetArea("default-sidebar", tenantClient),
    db.select({ id: schema.postCategories.id, name: schema.postCategories.name }).from(schema.postCategories).orderBy(schema.postCategories.name),
    db.select({ id: schema.postTags.id, name: schema.postTags.name }).from(schema.postTags).orderBy(schema.postTags.name),
  ]);

  async function handleSave(areaId: string, next: SidebarSection[]) {
    "use server";
    await saveWidgetAreaAction(slug, areaId, next);
  }

  return (
    <SectionCard title="Sidebar" description="Kolom samping di daftar artikel dan halaman baca artikel (layar lebar).">
      <WidgetAreaBuilder areaId="default-sidebar" initial={sections ?? []} categories={categories} tags={tags} onSave={handleSave} />
    </SectionCard>
  );
}
