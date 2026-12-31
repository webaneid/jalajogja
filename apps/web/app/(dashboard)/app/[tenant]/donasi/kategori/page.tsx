import { ListPage } from "@/components/dashboard/list-page";
import { hasReadAccess } from "@/lib/permissions";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { CampaignCategoryManageClient } from "@/components/donasi/campaign-category-manage-client";

export default async function KategoriDonasiPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "donasi")) redirect(`/app/${slug}/dashboard`);

  const { db, schema } = createTenantDb(slug);

  const categories = await db
    .select({
      id:            schema.campaignCategories.id,
      name:          schema.campaignCategories.name,
      slug:          schema.campaignCategories.slug,
      metaTitle:     schema.campaignCategories.metaTitle,
      metaDesc:      schema.campaignCategories.metaDesc,
      campaignCount: sql<number>`COUNT(${schema.campaigns.id})::int`,
    })
    .from(schema.campaignCategories)
    .leftJoin(
      schema.campaigns,
      sql`${schema.campaigns.categoryId} = ${schema.campaignCategories.id}`
    )
    .groupBy(
      schema.campaignCategories.id,
      schema.campaignCategories.name,
      schema.campaignCategories.slug,
      schema.campaignCategories.metaTitle,
      schema.campaignCategories.metaDesc,
    )
    .orderBy(schema.campaignCategories.sortOrder, schema.campaignCategories.name);

  return (
    <ListPage title="Kategori Campaign" description={`${categories.length} kategori`}>

      <CampaignCategoryManageClient
        slug={slug}
        initialCategories={categories as { id: string; name: string; slug: string; campaignCount: number; metaTitle: string | null; metaDesc: string | null }[]}
      />
    </ListPage>
  );
}
