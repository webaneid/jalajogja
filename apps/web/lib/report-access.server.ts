import "server-only";
// Penjaga halaman Laporan Tahunan + ambil satu laporan milik tenant.
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canDelete, canEdit, hasReadAccess } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";

export async function reportPageAccess(slug: string) {
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReportModule(access.tenant.tenantType)) notFound();
  if (!hasReadAccess(access.tenantUser, "laporan")) redirect(`/app/${slug}/dashboard`);
  return { access, editable: canEdit(access.tenantUser, "laporan"), deletable: canDelete(access.tenantUser, "laporan") };
}

export async function getReport(slug: string, id: string) {
  if (!isUuid(id)) notFound();
  const { db, schema } = createTenantDb(slug);
  const [row] = await db.select().from(schema.annualReports).where(eq(schema.annualReports.id, id)).limit(1);
  if (!row) notFound();
  return row;
}
