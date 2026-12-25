import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { resolveViewer } from "@/lib/announcements.server";

/** Tenant aktif + siapa pembacanya, untuk halaman publik /pengumuman. */
export const announcementContext = cache(async (slug: string) => {
  const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType })
    .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) notFound();
  const session = await auth.api.getSession({ headers: await headers() });
  return { tenant, viewer: await resolveViewer(tenant, session?.user?.id ?? null) };
});
