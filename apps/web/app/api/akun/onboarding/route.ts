export const dynamic = "force-dynamic";
// GET /api/akun/onboarding?slug= — langkah pendaftaran milik akun yang sedang login.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { getOnboarding, recordForumDecline } from "@/lib/onboarding.server";

export async function GET(req: NextRequest) {
  const none = NextResponse.json({ data: null }, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const slug = req.nextUrl.searchParams.get("slug") ?? "";
    if (!/^[a-z0-9-]{1,63}$/.test(slug)) return none;
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user?.id) return none;
    const identity = await getAkunIdentity(session.user.id);
    if (identity?.type !== "member" || !identity.memberId) return none;
    return NextResponse.json(
      { data: await getOnboarding(slug, identity.memberId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("[GET /api/akun/onboarding]", err);
    return NextResponse.json({ data: null }, { status: 500 });
  }
}

// POST { slug } — anggota yang login menjawab "Tidak mau gabung" di forum itu (hanya untuk dirinya).
export async function POST(req: NextRequest) {
  try {
    const { slug } = await req.json().catch(() => ({})) as { slug?: unknown };
    if (typeof slug !== "string" || !/^[a-z0-9-]{1,63}$/.test(slug)) return NextResponse.json({ ok: false }, { status: 400 });
    const session = await auth.api.getSession({ headers: req.headers });
    const identity = session?.user?.id ? await getAkunIdentity(session.user.id) : null;
    if (identity?.type !== "member" || !identity.memberId) return NextResponse.json({ ok: false }, { status: 401 });
    await recordForumDecline(slug, identity.memberId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/akun/onboarding]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
