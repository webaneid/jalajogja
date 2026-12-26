// Tata letak halaman untuk PDF — pasangan `components/document/document-editor.tsx`.
// Kop menempel tepi atas halaman 1; footer menempel tepi bawah tiap halaman; keduanya selebar kertas.
import { PAPERS, type Margins, type Paper } from "./document-style";

export type DocumentPage = {
  paper: Paper;
  margins: Margins;                                    // mm
  title: string;                                       // sudah di-escape
  headHtml?: string;                                   // mis. <link> font
  css: string;
  /** Kop gambar menempel tepi (bleed); kop teks mengikuti margin biasa. */
  header: { html: string; bleed: boolean; gap: number };
  footer?: { src: string; gap: number; ratio: number } | null; // ratio = tinggi/lebar gambar
  content: string;
};

export function buildDocumentHtml(d: DocumentPage): string {
  const { top, right, bottom, left } = d.margins;
  const width = PAPERS[d.paper].w;
  const footerHeight = d.footer ? width * d.footer.ratio : 0;
  // +0,3mm (±1px): Chromium mencetak sedikit lebih longgar daripada layar di batas halaman
  const reserve = d.footer ? footerHeight + d.footer.gap + 0.3 : 0;
  // Chromium MENGECILKAN seluruh halaman bila ada isi yang keluar area cetak (mis. margin negatif).
  // Karena itu margin kiri/kanan halaman = 0 dan jarak teks diatur lewat padding isi.
  const body = `<div class="doc-content">${d.content}</div>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${d.title}</title>
  ${d.headHtml ?? ""}
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page { margin: ${top}mm 0 ${d.footer ? 0 : bottom}mm 0; }
    ${d.header.bleed ? "@page :first { margin-top: 0; }" : ""}
    body { color: #000; background: #fff; }
    ${d.header.bleed
      ? `.doc-kop { padding-bottom: ${d.header.gap}mm; } .doc-kop img { display: block; width: ${width}mm; }`
      : `.doc-kop { padding: 0 ${right}mm 0 ${left}mm; }`}
    /* Lebar persis: sel tabel membulatkan ke piksel utuh dan menggeser pemenggalan baris */
    .doc-content { width: ${width}mm; padding: 0 ${right}mm 0 ${left}mm; }
    ${d.footer ? `/* Baris kosong di tfoot berulang tiap halaman = ruang untuk footer yang menempel tepi bawah */
    .doc-flow { width: 100%; table-layout: fixed; border-collapse: collapse; }
    .doc-flow > tbody > tr > td, .doc-flow > tfoot > tr > td { padding: 0; border: 0; vertical-align: top; }
    .doc-reserve { height: ${reserve}mm; }
    .doc-footer { position: fixed; left: 0; bottom: 0; width: ${width}mm; }
    .doc-footer img { display: block; width: ${width}mm; height: ${footerHeight}mm; }` : ""}
    ${d.css}
  </style>
</head>
<body>
  <div class="doc-kop">${d.header.html}</div>
  ${d.footer
    ? `<table class="doc-flow"><tbody><tr><td>${body}</td></tr></tbody><tfoot><tr><td><div class="doc-reserve"></div></td></tr></tfoot></table>
  <div class="doc-footer"><img src="${d.footer.src}" alt="" /></div>`
    : body}
</body>
</html>`;
}
