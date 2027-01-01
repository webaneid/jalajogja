// Pengaturan kertas dari Surat (letter_config): kertas, margin, huruf, kop, footer. Dipakai juga oleh Laporan.
import { safeImageUrl, safeMargin } from "@/lib/letter-safety";
import { PAPERS, type Paper } from "@/lib/document-style";
import { documentFonts } from "@/lib/fonts";

export function pageSettings(general: Record<string, unknown>, display: Record<string, unknown>) {
  const c = (general["letter_config"] ?? {}) as Record<string, unknown>;
  const paper: Paper = typeof c.paper_size === "string" && c.paper_size in PAPERS ? (c.paper_size as Paper) : "A4";
  return {
    paper,
    fonts: documentFonts(general, display),
    margins: {
      top: safeMargin(c.margin_top as number, 20), right: safeMargin(c.margin_right as number, 20),
      bottom: safeMargin(c.margin_bottom as number, 20), left: safeMargin(c.margin_left as number, 25),
    },
    headerUrl: safeImageUrl(c.header_image_url), footerUrl: safeImageUrl(c.footer_image_url),
    headerGap: safeMargin(c.header_gap as number, 6), footerGap: safeMargin(c.footer_gap as number, 6),
  };
}
export type PageSettings = ReturnType<typeof pageSettings>;
