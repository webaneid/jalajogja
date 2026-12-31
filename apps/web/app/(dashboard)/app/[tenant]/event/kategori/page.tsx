import { ListPage } from "@/components/dashboard/list-page";
import { createTenantDb } from "@jalajogja/db";
import { hasReadAccess } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { EventCategoryManageClient } from "@/components/event/event-category-manage-client";

export default async function KategoriEventPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  // Izin diperiksa di halaman juga — layout bukan batas keamanan (render parsial RSC)
  if (!hasReadAccess(access.tenantUser, "event")) redirect(`/app/${slug}/dashboard`);

  const { db, schema } = createTenantDb(slug);

  const categories = await db
    .select({
      id:         schema.eventCategories.id,
      name:       schema.eventCategories.name,
      slug:       schema.eventCategories.slug,
      metaTitle:  schema.eventCategories.metaTitle,
      metaDesc:   schema.eventCategories.metaDesc,
      eventCount: sql<number>`COUNT(${schema.events.id})::int`,
    })
    .from(schema.eventCategories)
    .leftJoin(
      schema.events,
      sql`${schema.events.categoryId} = ${schema.eventCategories.id}`
    )
    .groupBy(
      schema.eventCategories.id,
      schema.eventCategories.name,
      schema.eventCategories.slug,
      schema.eventCategories.metaTitle,
      schema.eventCategories.metaDesc,
    )
    .orderBy(schema.eventCategories.sortOrder, schema.eventCategories.name);

  return (
    <ListPage title="Kategori Event" description={`${categories.length} kategori`}>

      <EventCategoryManageClient
        slug={slug}
        initialCategories={categories as { id: string; name: string; slug: string; eventCount: number; metaTitle: string | null; metaDesc: string | null }[]}
      />
    </ListPage>
  );
}
