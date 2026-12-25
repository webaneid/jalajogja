import "server-only";

// Cloudflare Turnstile. Aktif hanya bila kedua kunci diisi di env.

export function turnstileSiteKey(): string | null {
  const site = process.env.TURNSTILE_SITE_KEY;
  return site && process.env.TURNSTILE_SECRET_KEY ? site : null;
}

/** true bila Turnstile mati, atau tokennya sah untuk `action` ini. Galat jaringan = ditolak. */
export async function verifyTurnstile(token: unknown, action: string): Promise<boolean> {
  if (!turnstileSiteKey()) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean; action?: string };
    // Kunci uji Cloudflare tidak mengembalikan action
    return data.success === true && (!data.action || data.action === action);
  } catch {
    console.error("[turnstile] verifikasi tidak bisa dihubungi");
    return false;
  }
}
