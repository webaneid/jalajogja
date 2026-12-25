import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { sameOrigin } from "@/lib/google-token.server";
import { listAnnouncements, markRead, resolveViewer } from "@/lib/announcements.server";

// Lonceng pengumuman (publik + anggota). Isi khusus anggota disaring di server berdasarkan sesi.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    const ctx = await context(new URL(req.url).searchParams.get("slug"));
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
    const body = (await req.json().catch(() => null)) as { slug?: unknown; ids?: unknown } | null;
    const ctx = await context(typeof body?.slug === "string" ? body.slug : null);
    if (!ctx) return Response.json({ error: "Tidak ditemukan." }, { status: 404 });
    const ids = Array.isArray(body!.ids)
      ? body!.ids.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 50)
      : [];
    await markRead(ctx.tenant.slug, ctx.viewer, ids);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[pengumuman POST]", err);
    return Response.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
