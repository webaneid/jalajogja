export const dynamic = "force-dynamic";
// GET  → { clientId }  (null = fitur mati)
// POST { idToken, password? } → sesi Better Auth, atau status yang butuh tindakan pengguna.
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prepareGoogleLogin } from "@/lib/google-login.server";
import { rateLimitGuard, checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  return NextResponse.json({ clientId: process.env.GOOGLE_CLIENT_ID || null });
}

const reply = (status: string, code = 200) => NextResponse.json({ status }, { status: code });

/** Cegah situs lain memakai peramban korban untuk masuk ke akun milik penyerang. */
function sameOrigin(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(req.headers.get("origin") ?? "").host === host
      && (req.headers.get("content-type") ?? "").startsWith("application/json");
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "google-login", 10, 60_000);
  if (blocked) return blocked;
  if (!process.env.GOOGLE_CLIENT_ID) return reply("disabled", 404);
  if (!sameOrigin(req)) return reply("forbidden", 403);

  try {
    const body = await req.json().catch(() => null) as { idToken?: unknown; password?: unknown } | null;
    const idToken = typeof body?.idToken === "string" ? body.idToken : "";
    if (!idToken) return reply("invalid", 400);

    const context = await auth.$context;
    const google = context.socialProviders.find((p) => p.id === "google");
    if (!google?.verifyIdToken || !(await google.verifyIdToken(idToken))) return reply("invalid", 401);
    const info = await google.getUserInfo({ idToken });
    const email = info?.user.email?.toLowerCase();
    if (!info || !email || info.user.emailVerified !== true) return reply("invalid", 401);

    const password = typeof body?.password === "string" ? body.password : undefined;
    if (password !== undefined && !checkRateLimit(`google-link:${email}`, 5, 10 * 60_000).allowed) {
      return reply("too_many", 429);
    }
    const status = await prepareGoogleLogin(
      { sub: String(info.user.id), email },
      { password },
    );
    if (status !== "ready") return reply(status, status === "wrong_password" ? 401 : 200);

    return await auth.api.signInSocial({
      body: { provider: "google", idToken: { token: idToken } },
      headers: req.headers,
      asResponse: true,
    });
  } catch (err) {
    console.error("[google-login]", err);
    return reply("error", 500);
  }
}
