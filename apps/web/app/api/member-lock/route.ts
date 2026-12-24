export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, tenantMemberships } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { getTenantAccess } from "@/lib/tenant";
import { hasFullAccess } from "@/lib/permissions";
import { acquireEditLock, releaseEditLock } from "@/lib/member-lock.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST { token, baseVersion?, release?, slug?, memberId? }
// slug+memberId = admin tenant; tanpa keduanya = anggota mengedit datanya sendiri.
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });

  const body = await req.json().catch(() => null) as
    { token?: unknown; baseVersion?: unknown; release?: unknown; beat?: unknown; slug?: unknown; memberId?: unknown } | null;
  const token = typeof body?.token === "string" && UUID.test(body.token) ? body.token : null;
  if (!body || !token) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  let memberId: string;
  let tenantId: string | null = null;
  if (body.slug !== undefined || body.memberId !== undefined) {
    if (typeof body.slug !== "string" || typeof body.memberId !== "string" || !UUID.test(body.memberId))
      return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
    const access = await getTenantAccess(body.slug);
    if (!access || !hasFullAccess(access.tenantUser, "anggota"))
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    const [m] = await db.select({ id: tenantMemberships.id }).from(tenantMemberships)
      .where(and(eq(tenantMemberships.tenantId, access.tenant.id), eq(tenantMemberships.memberId, body.memberId)))
      .limit(1);
    if (!m) return NextResponse.json({ error: "Anggota tidak ditemukan." }, { status: 404 });
    memberId = body.memberId;
    tenantId = access.tenant.id;
  } else {
    const identity = await getAkunIdentity(session.user.id);
    if (identity?.type !== "member" || !identity.memberId)
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    memberId = identity.memberId;
  }

  if (body.release) {
    await releaseEditLock(memberId, token, session.user.id);
    return NextResponse.json({ ok: true });
  }

  const res = await acquireEditLock({
    memberId, token, userId: session.user.id, holderName: session.user.name ?? "", holderTenantId: tenantId,
    beat: body.beat === true,
    baseVersion: Number.isInteger(body.baseVersion) ? (body.baseVersion as number) : 0,
  });
  if (res.ok || res.reason !== "locked") return NextResponse.json(res);

  // Nama hanya ditunjukkan ke pengurus tenant yang sama; anggota cukup "Pengurus"
  const holder = !tenantId ? "Pengurus"
    : res.holderTenantId === tenantId ? (res.holderName || "Pengurus lain")
    : res.holderTenantId ? "pengurus lain" : "anggota yang bersangkutan";
  return NextResponse.json({ ok: false, reason: "locked", holder });
}
