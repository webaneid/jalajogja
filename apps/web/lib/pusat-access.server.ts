import "server-only";
// Penjaga halaman khusus IKPM Pusat untuk laporan yang diterima (ADR-0017).
import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess, type TenantUserForPermission } from "@/lib/permissions";

export const canReadReceived = (tenantType: string, tenantUser: TenantUserForPermission) =>
  tenantType === "pusat" && hasReadAccess(tenantUser, "laporan");

export async function receivedReportsAccess(slug: string) {
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canReadReceived(access.tenant.tenantType, access.tenantUser)) redirect(`/app/${slug}/dashboard`);
  return access;
}
