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
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold">Kategori Event</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {categories.length} kategori
        </p>
      </div>

      <EventCategoryManageClient
        slug={slug}
        initialCategories={categories as { id: string; name: string; slug: string; eventCount: number; metaTitle: string | null; metaDesc: string | null }[]}
      />
    </div>
  );
}
