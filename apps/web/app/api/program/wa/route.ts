import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, tenants } from "@jalajogja/db";
import { checkRateLimit, getClientIp, rateLimitGuard } from "@/lib/rate-limit";
import { whatsappTarget } from "@/lib/sinergi-program.server";

// Tombol WhatsApp halaman program: catat klik lalu alihkan. Nomor tidak pernah tertulis di halaman.
export async function GET(req: NextRequest) {
  const blocked = rateLimitGuard(req, "program-wa", 30, 60_000);
  if (blocked) return blocked;
  try {
    const q = req.nextUrl.searchParams;
    const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType,
      customDomain: tenants.customDomain, customDomainStatus: tenants.customDomainStatus })
      .from(tenants).where(and(eq(tenants.slug, q.get("slug") ?? ""), eq(tenants.isActive, true))).limit(1);
    if (!tenant) return new NextResponse("Tidak ditemukan.", { status: 404 });
    const bot = /bot|crawl|spider|preview|facebookexternalhit|curl|wget/i.test(req.headers.get("user-agent") ?? "");
    const id = q.get("id") ?? "";
    const counted = !bot && checkRateLimit(`program-click:${getClientIp(req)}:${id.slice(0, 36)}`, 1, 86_400_000).allowed;
    const target = await whatsappTarget(tenant, id, counted);
    if (!target) return new NextResponse("Kontak tidak tersedia.", { status: 404 });
    // Domain dari database, bukan dari header permintaan
    const site = tenant.customDomainStatus === "active" && tenant.customDomain ? tenant.customDomain : "jalakarta.com";
    const text = encodeURIComponent(
      `Assalamu'alaikum. Saya menemukan informasi ${target.business} dari website ${site} (${target.program}).\n\n`
      + "Saya ..... dari lembaga ....., ingin bertanya perihal .....",
    );
    return NextResponse.redirect(`https://wa.me/${target.digits}?text=${text}`, {
      status: 302, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  } catch (err) {
    console.error("[program wa]", err);
    return new NextResponse("Gagal.", { status: 500 });
  }
}
