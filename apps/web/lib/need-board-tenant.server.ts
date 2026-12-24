import "server-only";
import { and, eq } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";

export async function getBoardTenant(slug: string) {
  const [t] = await db.select({ id: tenants.id }).from(tenants)
    .where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  return t ?? null;
}
