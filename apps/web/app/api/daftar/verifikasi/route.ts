export const dynamic = "force-dynamic";
// POST {} → kirim tautan verifikasi; POST { token } → pakai tautan. Selalu untuk akun yang sedang masuk.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sameOrigin } from "@/lib/google-token.server";
import { checkRateLimit, rateLimitGuard } from "@/lib/rate-limit";
import { confirmEmailVerification, sendEmailVerification } from "@/lib/tenant-application.server";

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "verifikasi-email", 10, 10 * 60_000);
  if (blocked) return blocked;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Permintaan ditolak." }, { status: 403 });
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) return NextResponse.json({ error: "Silakan masuk lebih dulu." }, { status: 401 });

  const { token } = (await req.json().catch(() => ({}))) as { token?: unknown };
  if (typeof token === "string" && token) {
    const ok = await confirmEmailVerification(session.user.id, token);
    return NextResponse.json(ok ? { ok: true } : { error: "Tautan tidak berlaku untuk akun ini." }, { status: ok ? 200 : 400 });
  }
  if (!checkRateLimit(`verifikasi-email:${session.user.id}`, 3, 15 * 60_000).allowed) {
    return NextResponse.json({ error: "Terlalu banyak permintaan. Coba lagi 15 menit lagi." }, { status: 429 });
  }
  await sendEmailVerification(session.user.id);
  return NextResponse.json({ ok: true });
}
