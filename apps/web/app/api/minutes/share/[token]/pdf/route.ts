export const dynamic = "force-dynamic";
// Unduh PDF lewat tautan bagikan (tanpa masuk). Dibatasi per IP karena merender PDF itu berat.
import { NextRequest, NextResponse } from "next/server";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";
import { checkRateLimit, rateLimitGuard } from "@/lib/rate-limit";
import { isActiveTenant } from "@/lib/tenant-active";
import { sharedMinutes, signedQr } from "@/lib/minutes-sign.server";
import { minutesPrintHtml } from "@/lib/minutes-print.server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const blocked = rateLimitGuard(req, "notulen-share-pdf", 10, 10 * 60_000);
  if (blocked) return blocked;
  const { token } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const row = slug && (await isActiveTenant(slug)) ? await sharedMinutes(slug, token) : null;
  if (!row) return fail("Tautan tidak berlaku.", 404);
  // Batas per tautan juga: satu tautan dari banyak IP tidak boleh menghabiskan antrean render
  if (!checkRateLimit(`notulen-share:${token}`, 30, 10 * 60_000).allowed) return fail("Terlalu sering. Coba lagi nanti.", 429);

  try {
    const { html, paper } = await minutesPrintHtml(slug, "", row, await signedQr(slug, row.id));
    const pdf = await renderLetterPdf(html, paper);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="notulen-${row.meetingDate}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof PdfBusyError) return fail("Sedang sibuk, coba lagi sebentar.", 503);
    console.error("[minutes share pdf]", (err as Error)?.name);
    return fail("Gagal membuat PDF.", 500);
  }
}
