import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { sameOrigin } from "@/lib/google-token.server";
import { listAnnouncements, markRead, resolveViewer } from "@/lib/announcements.server";
import { listOrgInbox, markOrgRead } from "@/lib/org-announcements.server";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";

// Lonceng pengumuman (publik + anggota). Isi khusus anggota disaring di server berdasarkan sesi.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lonceng dashboard: hanya pengurus organisasi itu. */
async function staff(slug: string | null) {
  const [access, session] = await Promise.all([slug ? getTenantAccess(slug) : null, getCurrentSession()]);
  return access && session?.user ? { access, userId: session.user.id } : null;
}

async function context(slug: string | null) {
  if (!slug) return null;
  const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType })
    .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) return null;
  const session = await auth.api.getSession({ headers: await headers() });
  return { tenant, viewer: await resolveViewer(tenant, session?.user?.id ?? null) };
}

export async function GET(req: Request) {
  try {
    const query = new URL(req.url).searchParams;
    if (query.get("dashboard")) {
      const s = await staff(query.get("slug"));
      if (!s) return Response.json({ error: "Akses ditolak." }, { status: 403 });
      return Response.json(
        { items: await listOrgInbox(s.access, s.userId), loggedIn: true },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const ctx = await context(query.get("slug"));
    if (!ctx) return Response.json({ error: "Tidak ditemukan." }, { status: 404 });
    return Response.json(
      { items: await listAnnouncements(ctx.tenant.slug, ctx.viewer), loggedIn: !!ctx.viewer.userId },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("[pengumuman GET]", err);
    return Response.json({ error: "Gagal memuat pengumuman." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return Response.json({ error: "Akses ditolak." }, { status: 403 });
    const body = (await req.json().catch(() => null)) as { slug?: unknown; ids?: unknown; dashboard?: unknown } | null;
    const slug = typeof body?.slug === "string" ? body.slug : null;
    const ids = Array.isArray(body?.ids)
      ? body.ids.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 50)
      : [];
    if (body?.dashboard === true) {
      const s = await staff(slug);
      if (!s) return Response.json({ error: "Akses ditolak." }, { status: 403 });
      await markOrgRead(s.access, s.userId, ids);
      return Response.json({ ok: true });
    }
    const ctx = await context(slug);
    if (!ctx) return Response.json({ error: "Tidak ditemukan." }, { status: 404 });
    await markRead(ctx.tenant.slug, ctx.viewer, ids);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[pengumuman POST]", err);
    return Response.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
