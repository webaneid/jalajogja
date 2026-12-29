import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasReadAccess, canManageUsers, canManageMembership, cleanPermissions } from "@/lib/permissions";
import { eq, sql } from "drizzle-orm";
import { getTerm } from "@/lib/officer-term.server";
import { DivisionManageClient } from "@/components/pengurus/division-manage-client";

export default async function PeriodeDivisiPage({
  params,
}: {
  params: Promise<{ tenant: string; id: string }>;
}) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);

  const tenantHandle = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantHandle;
  const term = await getTerm(tenantHandle, id);
  if (!term) notFound();

  const divisions = await tenantDb
    .select({
      id:           schema.divisions.id,
      name:         schema.divisions.name,
      code:         schema.divisions.code,
      description:  schema.divisions.description,
      parentId:     schema.divisions.parentId,
      sortOrder:    schema.divisions.sortOrder,
      isActive:     schema.divisions.isActive,
      permissions:  schema.divisions.permissions,
      officerCount: sql<number>`COUNT(${schema.officers.id})::int`,
    })
    .from(schema.divisions)
    .leftJoin(schema.officers, eq(schema.officers.divisionId, schema.divisions.id))
    .where(eq(schema.divisions.termId, term.id))
    .groupBy(
      schema.divisions.id,
      schema.divisions.name,
      schema.divisions.code,
      schema.divisions.description,
      schema.divisions.parentId,
      schema.divisions.sortOrder,
      schema.divisions.isActive,
      schema.divisions.permissions,
    )
    .orderBy(schema.divisions.sortOrder, schema.divisions.name);

  return (
    <div className="max-w-3xl space-y-5 p-6">
      <Link href={`/app/${slug}/pengurus/periode`} className="text-sm text-muted-foreground hover:text-foreground">← Periode</Link>
      <div>
        <h1 className="text-xl font-semibold">Divisi — {term.name}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {divisions.length} divisi. Hak akses divisi berlaku bagi pengurusnya yang diberi peran &quot;Ikut Divisi&quot;.
        </p>
      </div>

      <DivisionManageClient
        key={term.id}
        slug={slug}
        termId={term.id}
        readOnly={term.status === "closed" && !canManageMembership(access.tenantUser)}
        canSetPermissions={canManageUsers(access.tenantUser)}
        canSetParent={canManageMembership(access.tenantUser)}
        initialDivisions={divisions.map((d) => ({
          ...d,
          code:        d.code        ?? null,
          description: d.description ?? null,
          parentId:    d.parentId    ?? null,
          permissions: cleanPermissions(d.permissions),
        }))}
      />
    </div>
  );
}
