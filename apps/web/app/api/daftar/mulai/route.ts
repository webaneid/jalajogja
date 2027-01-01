export const dynamic = "force-dynamic";
// POST { email, turnstile } → kirim tautan pendaftaran. Jawaban sama untuk email terdaftar maupun tidak.
import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/google-token.server";
import { isOwnHost } from "@/lib/is-own-host";
import { requestSignup } from "@/lib/platform-account.server";
import { rateLimitGuard } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile.server";
import { isPlatformMailConfigured } from "@/lib/mail";

const reply = (status: string, code = 200) => NextResponse.json({ status }, { status: code });

export async function POST(req: NextRequest) {
  const blocked = rateLimitGuard(req, "daftar-mulai", 5, 10 * 60_000);
  if (blocked) return blocked;
  if (!isOwnHost(req.headers.get("host") ?? "")) return reply("not_found", 404);
  if (!sameOrigin(req)) return reply("forbidden", 403);

  try {
    const body = await req.json().catch(() => null) as { email?: unknown; turnstile?: unknown } | null;
    if (!(await verifyTurnstile(body?.turnstile, "daftar"))) return reply("captcha", 400);
    if (!isPlatformMailConfigured()) return reply("mail_off", 503);
    const status = await requestSignup(typeof body?.email === "string" ? body.email : "");
    return reply(status, status === "sent" ? 200 : status === "too_many" ? 429 : 400);
  } catch (err) {
    console.error("[daftar/mulai]", err);
    return reply("error", 500);
  }
}
