// Lampiran dokumentasi: satu kartu per kegiatan, susunan foto mengikuti jumlahnya.
// Ukuran dihitung dari rasio foto kegiatan yang umumnya melebar (±1,9:1) supaya orang di pinggir tidak terpotong.
import { escapeHtml } from "@/lib/letter-parts";

const RATIO = 1.9;
const GAP = 1.4; // mm

const mm = (n: number) => `${n.toFixed(2)}mm`;
const tile = (url: string, style: string) => `<div class="g-ph" style="${style};background-image:url('${escapeHtml(url)}')"></div>`;

/** Deret sama lebar. */
const row = (urls: string[], width: number) => {
  const w = (width - GAP * (urls.length - 1)) / urls.length;
  return `<div class="g-row">${urls.map((u) => tile(u, `width:${mm(w)};height:${mm(w / RATIO)}`)).join("")}</div>`;
};

/** Satu foto besar di kiri, sisanya (2–3) bertumpuk di kanan; semuanya serasio. */
function feature([first, ...rest]: string[], width: number) {
  const k = rest.length;
  const small = (width - GAP - GAP * (k - 1) * RATIO) / (k + 1);
  const big = width - GAP - small;
  return `<div class="g-row">${tile(first!, `width:${mm(big)};height:${mm(big / RATIO)}`)}
    <div class="g-stack">${rest.map((u) => tile(u, `width:${mm(small)};height:${mm(small / RATIO)}`)).join("")}</div></div>`;
}

function mosaic(urls: string[], width: number) {
  const n = urls.length;
  if (n === 2) return row(urls, width);
  if (n === 3 || n === 4) return feature(urls, width);
  if (n === 5) return row(urls.slice(0, 2), width) + row(urls.slice(2), width);
  const top = n === 8 ? 4 : 3;
  const rest = urls.slice(top);
  // Dibagi rata (maks. 4 per baris) supaya tidak ada satu foto tertinggal sendirian
  const lines = Math.ceil(rest.length / 4);
  let used = 0;
  const rows = Array.from({ length: lines }, (_, i) => {
    const take = Math.ceil((rest.length - used) / (lines - i));
    const part = rest.slice(used, used += take);
    return row(part, width);
  });
  return feature(urls.slice(0, top), width) + rows.join("");
}

export type GalleryItem = {
  tag: string;       // mis. "Program I · Silaturahim" atau "Rapat Kerja"
  title: string;
  meta: string[];    // tanggal, tempat, peserta
  story: string;     // HTML siap pakai (boleh "")
  result: string;    // HTML siap pakai (boleh "")
  photos: string[];
};

export function galleryHtml(items: GalleryItem[], width: number): string {
  return items.map((item, i) => {
    const result = item.result ? `<div class="g-result"><span>Capaian</span>${item.result}</div>` : "";
    const head = `<div class="g-head"><b class="g-no">${String(i + 1).padStart(2, "0")}</b>
      <div><p class="g-tag">${escapeHtml(item.tag)}</p><h4>${escapeHtml(item.title)}</h4>
      <p class="g-meta">${item.meta.filter(Boolean).map(escapeHtml).join(" &nbsp;•&nbsp; ")}</p></div></div>`;
    let body: string;
    if (item.photos.length === 1) {
      const photo = width * 0.6;
      body = `<div class="g-side">${tile(item.photos[0]!, `width:${mm(photo)};height:${mm(photo / RATIO)}`)}<div class="g-text">${item.story}${result}</div></div>`;
    } else {
      body = `${item.photos.length ? `<div class="g-mosaic">${mosaic(item.photos, width)}</div>` : ""}
        ${item.story || result ? `<div class="g-foot">${item.story ? `<div class="g-text">${item.story}</div>` : ""}${result}</div>` : ""}`;
    }
    return `<article class="g-card">${head}${body}</article>`;
  }).join("");
}

export const galleryCss = (color: string) => `
.g-card { break-inside: avoid; margin-bottom: 7mm; padding-bottom: 6mm; border-bottom: 1px solid #e2e2e2; }
.g-card:last-child { border-bottom: 0; }
.g-head { display: flex; gap: 3.5mm; align-items: flex-start; margin-bottom: 3mm; font-family: Inter, Arial, sans-serif; }
.g-head p { text-align: left; margin: 0; }
.g-no { flex: none; font-size: 26pt; font-weight: 800; line-height: 1; color: ${color}; letter-spacing: -.02em; }
.g-tag { font-size: 7.5pt; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: ${color}; line-height: 1.3; }
.g-head h4 { font-size: 13pt; font-weight: 800; line-height: 1.25; }
.g-meta { font-size: 8.5pt; color: #555; line-height: 1.4; }
.g-mosaic { border-radius: 2.5mm; overflow: hidden; display: flex; flex-direction: column; gap: ${GAP}mm; }
.g-row { display: flex; gap: ${GAP}mm; }
.g-stack { display: flex; flex-direction: column; gap: ${GAP}mm; }
.g-ph { flex: none; background-size: cover; background-position: 50% 35%; }
.g-side { display: flex; gap: 4mm; align-items: flex-start; }
.g-side > .g-ph { border-radius: 2.5mm; }
.g-side > .g-text { flex: 1; min-width: 0; }
.g-foot { display: flex; gap: 4mm; align-items: flex-start; margin-top: 3mm; }
.g-foot > .g-text { flex: 1; min-width: 0; }
.g-text .rich p, .g-text .rich li { font-size: 10pt; line-height: 1.4; text-align: left; }
.g-result { font-family: Inter, Arial, sans-serif; background: ${color}12; border-left: 3px solid ${color}; border-radius: 0 2mm 2mm 0; padding: 2.5mm 3mm; }
.g-foot > .g-result { width: 34%; flex: none; }
.g-foot > .g-result:only-child { width: 100%; }
.g-side .g-result { margin-top: 2mm; }
.g-result span { display: block; font-size: 7pt; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: ${color}; margin-bottom: 1mm; }
.g-result .rich p, .g-result .rich li { font-family: Inter, Arial, sans-serif; font-size: 9pt; font-weight: 600; line-height: 1.35; text-align: left; margin: 0; min-height: 0; }
`;
