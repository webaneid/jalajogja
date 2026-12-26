export const dynamic = "force-dynamic";
// POST /api/akun/upgrade-member — akun publik menjadi anggota. Pemilik ditentukan dari sesi.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimitGuard, checkRateLimit } from "@/lib/rate-limit";
import { upgradeToMember } from "@/lib/upgrade-member.server";

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "upgrade-member", 10, 60_000);
  if (blocked) return blocked;

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  if (!checkRateLimit(`upgrade-member:${session.user.id}`, 5, 10 * 60_000).allowed)
    return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." }, { status: 429 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Body tidak valid" }, { status: 400 });
  const str = (v: unknown) => typeof v === "string" ? v : "";

  try {
    const res = await upgradeToMember(session.user.id, {
      slug: str(body.slug), agreed: body.agreed === true, name: str(body.name), stambuk: str(body.stambuk),
      claimMemberId: str(body.claimMemberId) || undefined, claimToken: str(body.claimToken) || undefined,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[POST /api/akun/upgrade-member]", err);
    return NextResponse.json({ error: "Terjadi kesalahan. Coba lagi." }, { status: 500 });
  }
}
