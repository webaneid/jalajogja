export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { getSuratScope, hasReadAccess } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";
import { loadReportData } from "@/lib/report-data.server";
import { buildReportHtml } from "@/lib/report-html";
import { PdfBusyError, renderLetterPdf } from "@/lib/letter-pdf.server";
import { publicUrl } from "@/lib/minio";
import { pageSettings } from "@/lib/page-settings";
import { pdfCoverPhoto, pdfPhotos } from "@/lib/report-photos.server";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const access = slug ? await getTenantAccess(slug) : null;
  if (!access || !hasReportModule(access.tenant.tenantType) || !hasReadAccess(access.tenantUser, "laporan")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  if (!isUuid(id)) return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });

  const { db, schema } = createTenantDb(slug);
  const [report] = await db.select().from(schema.annualReports).where(eq(schema.annualReports.id, id)).limit(1);
  if (!report) return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });

  try {
    const data = await loadReportData(slug, access.tenant, report);
    const ids = data.activities.flatMap((a) => a.photoIds);
    const coverPhotoId = data.cover?.photoId ?? ids[0] ?? null;
    const coverCustomId = data.cover?.design === "custom" ? data.cover.customId ?? null : null;
    const wanted = [...new Set([...ids, coverPhotoId, coverCustomId].filter((x): x is string => !!x))];
    const media = wanted.length
      ? await db.select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
          .from(schema.media).where(inArray(schema.media.id, wanted))
      : [];
    const photos = await pdfPhotos(media.map((m) => {
      const variants = m.variants as Record<string, string> | null;
      return { id: m.id, url: publicUrl(slug, variants?.medium ?? variants?.large ?? m.path) };
    }));
    const page = pageSettings(data.settings.general);
    const coverImage = async (mediaId: string | null) => {
      const m = media.find((x) => x.id === mediaId);
      if (!m) return null;
      const v = m.variants as Record<string, string> | null;
      // "medium" sebelum "original": original bisa berupa potongan persegi (hasil unggah modul lain)
      return pdfCoverPhoto(publicUrl(slug, v?.large ?? v?.medium ?? m.path));
    };
    const [coverPhoto, coverCustom] = await Promise.all([coverImage(coverPhotoId), coverImage(coverCustomId)]);

    const pdf = await renderLetterPdf(buildReportHtml({
      year: report.year, data, photos,
      showLetterList: getSuratScope(access.tenantUser) === "all",
      cover: { photo: coverPhoto, custom: coverCustom },
      logoUrl: (data.settings.general["logo_url"] as string | undefined) ?? null,
    }), page.paper);

    // Nama berkas sesuai pedoman: LAPORAN TAHUNAN_PC|FORUM_NAMA_TAHUN
    const clean = data.value("identity.name").replace(/[\\/:*?"<>|\u0000-\u001F]+/g, " ").trim().slice(0, 80);
    // Kata "Forum"/"PC" tidak diulang bila sudah ada di nama organisasi
    const prefix = data.forum ? "FORUM" : "PC";
    const filename = `LAPORAN TAHUNAN_${prefix}_${clean.toUpperCase().replace(new RegExp(`^${prefix}[ _]+`), "")}_${report.year}.pdf`;
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="laporan-${report.year}.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof PdfBusyError) return NextResponse.json({ error: "Sedang sibuk, coba lagi sebentar." }, { status: 503 });
    console.error("[report pdf]", err);
    return NextResponse.json({ error: "Gagal membuat PDF." }, { status: 500 });
  }
}
