export const dynamic = "force-dynamic";
// PDF laporan yang diterima IKPM Pusat (ADR-0017). Hanya pengurus Pusat berizin "laporan".
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, reportSubmissions } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { isActiveTenant } from "@/lib/tenant-active";
import { isUuid } from "@/lib/activities";
import { canReadReceived } from "@/lib/pusat-access.server";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!slug || !(await isActiveTenant(slug))) return fail("Akses ditolak.", 403);
  const access = await getTenantAccess(slug);
  if (!access || !canReadReceived(access.tenant.tenantType, access.tenantUser)) return fail("Akses ditolak.", 403);
  if (!isUuid(id)) return fail("Laporan tidak ditemukan.", 404);

  try {
    const [doc] = await db.select({ html: reportSubmissions.html, paper: reportSubmissions.paper, filename: reportSubmissions.filename })
      .from(reportSubmissions).where(eq(reportSubmissions.id, id)).limit(1);
    if (!doc) return fail("Laporan tidak ditemukan.", 404);
    const pdf = await renderLetterPdf(doc.html, doc.paper);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="laporan.pdf"; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof PdfBusyError) return fail("Sedang sibuk, coba lagi sebentar.", 503);
    console.error("[report submission pdf]", err);
    return fail("Gagal membuat PDF.", 500);
  }
}
