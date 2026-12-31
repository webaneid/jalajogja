export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getMinutes, minutesAccess } from "@/lib/minutes.server";
import { signedQr } from "@/lib/minutes-sign.server";
import { minutesPrintHtml } from "@/lib/minutes-print.server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const access = slug ? await minutesAccess(slug) : null;
  if (!access) return fail("Akses ditolak.", 403);
  if (!checkRateLimit(`notulen-pdf:${access.tenantUser.id}`, 30, 10 * 60_000).allowed) return fail("Terlalu sering. Coba lagi nanti.", 429);
  const row = await getMinutes(slug, access, id);
  if (!row) return fail("Notulen tidak ditemukan.", 404);

  try {
    const { html, paper } = await minutesPrintHtml(slug, access.tenant.name, row, await signedQr(slug, row.id));
    const pdf = await renderLetterPdf(html, paper);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="notulen-${row.meetingDate}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof PdfBusyError) return fail("Sedang sibuk, coba lagi sebentar.", 503);
    console.error("[minutes pdf]", (err as Error)?.name);
    return fail("Gagal membuat PDF.", 500);
  }
}
