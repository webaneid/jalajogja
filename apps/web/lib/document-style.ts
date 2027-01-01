import { FIELD_STYLE } from "./document-fields";
import { fontFaceCss, fontStack, fontVars, type FontPair } from "./fonts";
// Satu sumber ukuran kertas dan gaya isi dokumen — dipakai editor di layar DAN HTML untuk PDF.
export const PAPERS = { A4: { w: 210, h: 297 }, F4: { w: 215, h: 330 }, Letter: { w: 215.9, h: 279.4 } } as const;
export type Paper = keyof typeof PAPERS;
export type Margins = { top: number; right: number; bottom: number; left: number }; // mm

// JANGAN dibulatkan: selisih < 1px cukup untuk memindahkan satu baris ke halaman lain dibanding PDF
export const mmToPx = (mm: number) => (mm * 96) / 25.4;

/** Hanya editor: penanda garis ganti halaman (tidak ikut tercetak). */
export const EDITOR_ONLY_CSS = `.doc-body .doc-break::before { content: "— ganti halaman —"; position: absolute; left: 0; right: 0; top: 0; text-align: center; font: 11px sans-serif; color: #a1a1aa; border-top: 1px dashed #d4d4d8; }
.doc-body .doc-break[data-lampiran]::before { content: "— lampiran —"; }
.doc-body .doc-break.ProseMirror-selectednode::before { color: #2563eb; border-color: #2563eb; }
/* Paket paginasi membuat blok kosong jadi tabel selebar 100% — sel Rincian harus tetap selebar kolomnya */
.doc-body .doc-field-label { display: block !important; width: var(--doc-label, 35mm) !important; }
.doc-body .doc-field-value { display: block !important; width: auto !important; }`;

export function documentBodyCss(scope: string, fonts: FontPair): string {
  return `
${fontFaceCss([fonts.heading, fonts.body])}
${fontVars(fonts)}
${scope} { font-family: ${fontStack(fonts.body)}; font-size: 11pt; line-height: 13.5pt; color: #000; text-align: justify; }
/* Aturan spasi & ligatur HARUS sama dengan editor (ProseMirror), kalau tidak pemenggalan baris berbeda */
${scope} p, ${scope} li, ${scope} th, ${scope} td, ${scope} h1, ${scope} h2, ${scope} h3 { white-space: break-spaces; overflow-wrap: break-word; font-variant-ligatures: none; font-feature-settings: "liga" 0; }
${scope} p { margin: 0 0 8px; min-height: 13.5pt; orphans: 1; widows: 1; }
${scope} h1, ${scope} h2, ${scope} h3 { font-family: ${fontStack(fonts.heading)}; font-weight: bold; margin: 0 0 8px; line-height: 1.3; }
${scope} h1 { font-size: 16pt; } ${scope} h2 { font-size: 14pt; } ${scope} h3 { font-size: 11pt; }
${scope} ul { list-style: disc; } ${scope} ol { list-style: decimal; }
${scope} ul, ${scope} ol { margin: 0 0 8px 24px; padding: 0; }
${scope} li { margin-bottom: 4px; }
${scope} li p { margin: 0; }
${scope} strong { font-weight: bold; } ${scope} em { font-style: italic; } ${scope} u { text-decoration: underline; }
${scope} table { width: 100%; }
/* Garis tunggal per sel: editor tidak menggabungkan garis seperti PDF, sehingga garis dobel mengubah tinggi baris */
${scope} table { border-collapse: separate !important; border-spacing: 0; }
${scope} th, ${scope} td { border: solid #000; border-width: 0 1px 1px 0; padding: 4px 8px; vertical-align: top; text-align: left; }
${scope} th:first-child, ${scope} td:first-child { border-left-width: 1px; }
${scope} tr:first-child > th, ${scope} tr:first-child > td { border-top-width: 1px; }
/* Paket memaksa kata dipotong di tabel; PDF tidak */
${scope} table tr td, ${scope} table tr th { word-break: normal; }
/* Blok Rincian (label : isian) */
${scope} .doc-field-label { ${FIELD_STYLE.label(0).replace("width:0mm;", "")};width: var(--doc-label, 35mm); }
${scope} .doc-field-value { ${FIELD_STYLE.value}; }
${scope} .doc-field-value::before { content: ":"; ${FIELD_STYLE.colon}; }
/* Ganti halaman manual */
${scope} .doc-break { display: block; position: relative; overflow: visible; min-height: 1px; }
/* Garis tepi 1px dari paket mengurangi lebar tulis 2px dibanding PDF; kertas sudah punya bayangan */
${scope}.rm-with-pagination { border: 0 !important; }
/* Kepala/kaki halaman milik paket paginasi (ada di dalam isi) tidak boleh ikut jarak paragraf — menggeser baris */
${scope} [class*="rm-"] p { margin: 0; min-height: 0; }
/* Paket menaruhnya sebagai inline-flex → tersisa celah garis dasar ±8px di halaman 1 */
${scope} .rm-first-page-header, ${scope} .rm-page-footer { display: flex !important; }
`;
}
