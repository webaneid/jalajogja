export const dynamic = "force-dynamic";
// POST { token | idToken, submit?, name, whatsapp, password, claim, agreed }
// Tanpa submit = periksa saja (tidak menulis apa pun). Identitas email SELALU dari server (token / Google).
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sameOrigin, verifyGoogleToken } from "@/lib/google-token.server";
import { isOwnHost } from "@/lib/is-own-host";
import {
  checkSignup, consumeSignupToken, createPlatformAccount, emailFromSignupToken, type ProvenEmail,
} from "@/lib/platform-account.server";
import { rateLimitGuard } from "@/lib/rate-limit";

const reply = (status: string, code = 200) => NextResponse.json({ status }, { status: code });
const text = (v: unknown) => (typeof v === "string" ? v : "");

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "daftar-selesai", 15, 10 * 60_000);
  if (blocked) return blocked;
  if (!isOwnHost(req.headers.get("host") ?? "")) return reply("not_found", 404);
  if (!sameOrigin(req)) return reply("forbidden", 403);

  try {
    const body = (await req.json().catch(() => null) ?? {}) as Record<string, unknown>;
    const token = text(body.token);
    const idToken = text(body.idToken);

    let proven: ProvenEmail;
    if (idToken) {
      const info = await verifyGoogleToken(idToken);
      if (!info) return reply("invalid", 401);
      // Email non-Gmail/Workspace tidak dijamin Google saat ini → buktikan lewat tautan email
      if (!info.emailAuthoritative) return reply("use_email", 400);
      proven = { email: info.email, name: info.name, googleSub: info.sub };
    } else {
      const email = await emailFromSignupToken(token);
      if (!email) return reply("expired", 410);
      proven = { email, name: "" };
    }

    if (body.submit !== true) return NextResponse.json(await checkSignup(proven));

    const error = await createPlatformAccount(proven, {
      name: text(body.name), whatsapp: text(body.whatsapp), password: text(body.password),
      claim: body.claim === true, agreed: body.agreed === true,
    });
    if (error) return reply(error, 400);
    if (token) await consumeSignupToken(token);

    // Langsung masuk: cookie sesi dipasang oleh Better Auth
    return idToken
      ? await auth.api.signInSocial({ body: { provider: "google", idToken: { token: idToken } }, headers: req.headers, asResponse: true })
      : await auth.api.signInEmail({ body: { email: proven.email, password: text(body.password) }, headers: req.headers, asResponse: true });
  } catch (err) {
    console.error("[daftar/selesai]", err);
    return reply("error", 500);
  }
}
