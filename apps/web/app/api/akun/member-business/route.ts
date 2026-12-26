export const dynamic = "force-dynamic";
import { claimFromRequest, getEditVersion, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { NextRequest, NextResponse }                        from "next/server";
import { eq }                                                from "drizzle-orm";
import {
  db, members,     } from "@jalajogja/db";
import { loadBusinesses } from "@/lib/member-data/loaders.server";
import { auth }            from "@/lib/auth";
import { getAkunIdentity }  from "@/lib/akun-identity";
import { saveBusinesses, CollectionInputError, type BusinessInput } from "@/lib/member-data/collections.server";

async function getSessionMember(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return { error: "Login diperlukan.", status: 401 as const, member: null };
  const identity = await getAkunIdentity(session.user.id);
  if (!identity || identity.type !== "member" || !identity.memberId) {
    return { error: "Bukan anggota IKPM.", status: 403 as const, member: null };
  }
  return { error: null, status: 200 as const, member: { id: identity.memberId } };
}

// ── GET /api/akun/member-business ─────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });
  const lockVersion = await getEditVersion(member.id);   // sebelum membaca data

  const rows = await loadBusinesses(member.id);

  return NextResponse.json({ success: true, data: rows, lockVersion });
}

// ── POST /api/akun/member-business — replace-all ──────────────────────────────
export async function POST(req: NextRequest) {
  const { error, status, member } = await getSessionMember(req);
  if (error || !member) return NextResponse.json({ error }, { status });

  const body = (await req.json().catch(() => null) ?? {}) as { entries?: BusinessInput[] };

  if (!Array.isArray(body.entries) || body.entries.length > 50)
    return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });

  if (!(await claimFromRequest(req, member.id)))
    return NextResponse.json({ error: LOCK_LOST_MESSAGE }, { status: 423 });

  try {
    const ids = await saveBusinesses(member.id, body.entries);
    return NextResponse.json({ success: true, ids });
  } catch (err) {
    if (err instanceof CollectionInputError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[POST /api/akun/member-business]", err);
    return NextResponse.json({ error: "Gagal menyimpan." }, { status: 500 });
  }
}
