import "server-only";
// Susun dokumen PDF laporan (dipakai rute PDF dan saat laporan difinalkan).
import { inArray } from "drizzle-orm";
import { createTenantDb, type ReportContent } from "@jalajogja/db";
import { loadReportData, type ReportTenant } from "@/lib/report-data.server";
import { buildReportHtml } from "@/lib/report-html";
import { publicUrl } from "@/lib/minio";
import { pageSettings } from "@/lib/page-settings";
import { pdfCoverPhoto, pdfPhotos } from "@/lib/report-photos.server";

type Report = { year: number; periodStart: string; periodEnd: string; content: ReportContent };
type Signers = Parameters<typeof buildReportHtml>[0]["signers"];

export async function buildReportDocument(
  slug: string, tenant: ReportTenant, report: Report, opts: { showLetterList: boolean; signers?: Signers },
) {
  const { db, schema } = createTenantDb(slug);
  const data = await loadReportData(slug, tenant, report);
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
  const coverImage = async (mediaId: string | null) => {
    const m = media.find((x) => x.id === mediaId);
    if (!m) return null;
    const v = m.variants as Record<string, string> | null;
    // "medium" sebelum "original": original bisa berupa potongan persegi (hasil unggah modul lain)
    return pdfCoverPhoto(publicUrl(slug, v?.large ?? v?.medium ?? m.path));
  };
  const [coverPhoto, coverCustom] = await Promise.all([coverImage(coverPhotoId), coverImage(coverCustomId)]);

  const html = buildReportHtml({
    year: report.year, data, photos,
    showLetterList: opts.showLetterList,
    signers: opts.signers,
    cover: { photo: coverPhoto, custom: coverCustom },
    logoUrl: (data.settings.general["logo_url"] as string | undefined) ?? null,
  });

  // Nama berkas sesuai pedoman: LAPORAN TAHUNAN_PC|FORUM_NAMA_TAHUN
  const clean = data.value("identity.name").replace(/[\\/:*?"<>|\u0000-\u001F]+/g, " ").trim().slice(0, 80);
  // Kata "Forum"/"PC" tidak diulang bila sudah ada di nama organisasi
  const prefix = data.forum ? "FORUM" : "PC";
  const filename = `LAPORAN TAHUNAN_${prefix}_${clean.toUpperCase().replace(new RegExp(`^${prefix}[ _]+`), "")}_${report.year}.pdf`;
  const { filled, income, expense, closing } = data.finance;
  const summary = { filled: !!filled, income, expense, closing };
  return { html, paper: pageSettings(data.settings.general, data.settings.display).paper, filename, summary };
}
