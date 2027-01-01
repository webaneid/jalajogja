export const dynamic = "force-dynamic";
// PDF Laporan Tahunan. Dua pintu: pengurus berizin "laporan", atau penanda tangan yang ditunjuk (token + akun sendiri).
// Sesudah tanda tangan diminta, yang disajikan dokumen tersimpan (disusun ulang selama belum ditandatangani).
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getTenantAccess } from "@/lib/tenant";
import { isActiveTenant } from "@/lib/tenant-active";
import { getSuratScope, hasReadAccess } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";
import { buildReportDocument } from "@/lib/report-pdf.server";
import { finalDocument, isSigner, refreshDraft, signContext } from "@/lib/report-sign.server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!slug || !(await isActiveTenant(slug))) return fail("Akses ditolak.", 403);
  if (!isUuid(id)) return fail("Laporan tidak ditemukan.", 404);

  try {
    let doc: { html: string; paper: string; filename: string } | null;
    if (token) {
      const session = await auth.api.getSession({ headers: await headers() });
      const ctx = await signContext(slug, token);
      if (!session?.user?.id || !ctx || ctx.sig.reportId !== id || !(await isSigner(ctx.sig.memberId, session.user.id)))
        return fail("Akses ditolak.", 403);
      doc = await finalDocument(slug, id, { letters: true });
    } else {
      const access = await getTenantAccess(slug);
      if (!access || !hasReportModule(access.tenant.tenantType) || !hasReadAccess(access.tenantUser, "laporan"))
        return fail("Akses ditolak.", 403);
      const letters = getSuratScope(access.tenantUser) === "all";
      await refreshDraft(slug, id);
      doc = await finalDocument(slug, id, { letters });
      if (!doc) {
        const { db, schema } = createTenantDb(slug);
        const [report] = await db.select().from(schema.annualReports).where(eq(schema.annualReports.id, id)).limit(1);
        if (report) doc = await buildReportDocument(slug, access.tenant, report, { showLetterList: letters });
      }
    }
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
    console.error("[report pdf]", err);
    return fail("Gagal membuat PDF.", 500);
  }
}
