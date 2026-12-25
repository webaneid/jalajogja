export const dynamic = "force-dynamic";
// POST { idToken, path, slug }                       → periksa (tidak menulis apa pun)
// POST { idToken, path, slug, submit: true, ... }    → buat akun + sesi Better Auth
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { rateLimitGuard } from "@/lib/rate-limit";
import { sameOrigin, verifyGoogleToken } from "@/lib/google-token.server";
import { checkGoogleRegister, createGoogleAccount } from "@/lib/google-register.server";

const reply = (status: string, code = 200) => NextResponse.json({ status }, { status: code });
const text = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "google-register", 10, 60_000);
  if (blocked) return blocked;
  if (!process.env.GOOGLE_CLIENT_ID) return reply("disabled", 404);
  if (!sameOrigin(req)) return reply("forbidden", 403);

  try {
    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const idToken = text(body?.idToken);
    const path = body?.path === "member" || body?.path === "public" ? body.path : null;
    if (!body || !idToken || !path) return reply("invalid", 400);

    const google = await verifyGoogleToken(idToken);
    if (!google) return reply("invalid", 401);

    if (body.submit !== true) return NextResponse.json(await checkGoogleRegister(google, path));

    const error = await createGoogleAccount(google, {
      path,
      slug:     text(body.slug),
      claim:    body.claim === true,
      name:     text(body.name),
      whatsapp: text(body.whatsapp),
      stambuk:  text(body.stambuk),
      agreed:   body.agreed === true,
    });
    if (error) return reply(error, 409);

    return await auth.api.signInSocial({
      body: { provider: "google", idToken: { token: idToken } },
      headers: req.headers,
      asResponse: true,
    });
  } catch (err) {
    console.error("[google-register]", err);
    return reply("error", 500);
  }
}
