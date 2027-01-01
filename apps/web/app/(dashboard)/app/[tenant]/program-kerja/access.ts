import "server-only";
import { notFound, redirect } from "next/navigation";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";
import { pageSettings } from "@/lib/page-settings";

export async function programPageAccess(slug: string) {
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  const tc = createTenantDb(slug);
  const scope = await programScope(tc, access.tenantUser);
  if (!hasProgramAccess(scope)) notFound();
  return { access, tc, scope, page: async () => pageSettings(await getSettings(tc, "general"), await getSettings(tc, "display")) };
}
