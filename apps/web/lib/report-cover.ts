// Sampul Laporan Tahunan. Satu sumber untuk pratinjau di layar (client) dan PDF. Semua teks di-escape.
import { escapeHtml } from "@/lib/letter-parts";

export const COVER_DESIGNS = [
  { id: "1", label: "Blok", hint: "Foto di atas, warna organisasi di bawah" },
  { id: "2", label: "Foto Penuh", hint: "Foto memenuhi halaman" },
  { id: "3", label: "Editorial", hint: "Latar putih, garis warna" },
  { id: "custom", label: "Sampul Sendiri", hint: "Unggah desain jadi" },
] as const;
export type CoverDesign = typeof COVER_DESIGNS[number]["id"];
export const isCoverDesign = (v: unknown): v is CoverDesign => COVER_DESIGNS.some((d) => d.id === v);

export const COVER_TEXT_KEYS = ["cover.kicker", "cover.year", "cover.name", "cover.tagline", "cover.place", "cover.date"] as const;

export type CoverProps = {
  design: CoverDesign;
  logo: string | null;
  photo: string | null;
  custom: string | null;
  focus: number;          // posisi mendatar foto, 0 (kiri) – 100 (kanan)
  text: Record<typeof COVER_TEXT_KEYS[number], string>;
};

const e = escapeHtml;
const longDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)
  ? new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : d;

export function coverHtml(p: CoverProps): string {
  if (p.design === "custom" && p.custom) {
    return `<section class="cover cv cv-custom"><div class="cv-full" style="background-image:url('${e(p.custom)}')"></div></section>`;
  }
  const design = p.design === "custom" ? "1" : p.design;
  const focus = Math.min(100, Math.max(0, Math.round(p.focus)));
  const photo = (cls: string) => p.photo
    ? `<div class="${cls}" style="background-image:url('${e(p.photo)}');background-position:${focus}% 40%"></div>`
    : `<div class="${cls} cv-pattern"></div>`;
  const logo = p.logo ? `<div class="cv-logo"><img src="${e(p.logo)}" alt=""></div>` : "";
  const t = p.text;
  const date = e([t["cover.place"], longDate(t["cover.date"])].filter(Boolean).join(", "));
  const titles = `<p class="cv-kicker">${e(t["cover.kicker"])}</p>
    <p class="cv-year">${e(t["cover.year"])}</p>
    <p class="cv-name">${e(t["cover.name"])}</p>
    ${t["cover.tagline"] ? `<p class="cv-tagline">${e(t["cover.tagline"])}</p>` : ""}`;

  if (design === "2") {
    return `<section class="cover cv cv2">${photo("cv-full")}<div class="cv-shade"></div>${logo}
      <div class="cv-body">${titles}<p class="cv-date">${date}</p></div></section>`;
  }
  if (design === "3") {
    return `<section class="cover cv cv3"><div class="cv-band"></div>${logo}
      <div class="cv-body">${titles}</div>${photo("cv-photo")}<p class="cv-date">${date}</p></section>`;
  }
  return `<section class="cover cv cv1">${p.photo ? photo("cv-photo") : ""}
    <div class="cv-body">${logo}${titles}<p class="cv-date">${date}</p></div></section>`;
}

export const coverCss = (w: number, h: number, color: string) => `
.cv { page: cover; position: relative; z-index: 5; width: ${w}mm; height: ${h}mm; margin-bottom: -1mm; overflow: hidden; break-after: page; font-family: var(--doc-heading, Arial); background: #fff; }
.cv p { margin: 0; padding: 0; text-align: left; line-height: 1.2; overflow-wrap: anywhere; }
.cv-full { position: absolute; inset: 0; background-size: cover; background-position: center; }
.cv-pattern { background-color: ${color}; background-image: repeating-linear-gradient(135deg, rgba(255,255,255,.09) 0 6mm, transparent 6mm 14mm) !important; }
.cv-logo { align-self: flex-start; background: #fff; border-radius: 3mm; padding: 3mm 5mm; }
.cv-logo img { display: block; height: 18mm; width: auto; min-width: 18mm; max-width: 70mm; object-fit: contain; }
.cv .cv-kicker { font-size: 17pt; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; }
.cv .cv-year { font-size: 76pt; font-weight: 800; line-height: 1.05; }
.cv .cv-name { font-size: 24pt; font-weight: 800; margin-top: 7mm; }
.cv .cv-tagline { font-size: 12pt; margin-top: 4mm; opacity: .92; }
.cv .cv-date { font-size: 10pt; margin-top: 8mm; opacity: .9; }

.cv1 { display: flex; flex-direction: column; background: ${color}; color: #fff; }
.cv1 .cv-photo { height: 125mm; flex: none; background-size: cover; }
.cv1 .cv-body { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 14mm 20mm; background: rgba(0,0,0,.28); }
.cv1 .cv-logo { margin-bottom: 9mm; }

.cv2 { background: ${color}; color: #fff; }
.cv2 .cv-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0,0,0,.18) 0%, rgba(0,0,0,0) 30%, ${color}d9 66%, ${color} 88%); }
.cv2 .cv-logo { position: absolute; top: 16mm; left: 18mm; }
.cv2 .cv-body { position: absolute; left: 18mm; right: 18mm; bottom: 18mm; }

.cv3 { color: #16181d; }
.cv3 .cv-band { position: absolute; left: 0; top: 0; bottom: 0; width: 12mm; background: ${color}; }
.cv3 .cv-logo { position: absolute; top: 14mm; left: 24mm; padding: 0; }
.cv3 .cv-body { position: absolute; left: 28mm; right: 16mm; top: 46mm; }
.cv3 .cv-kicker { color: ${color}; font-size: 15pt; }
.cv3 .cv-year { color: ${color}; font-size: 110pt; letter-spacing: -.04em; line-height: 1; margin-top: 2mm; }
.cv3 .cv-photo { position: absolute; left: 28mm; right: 0; bottom: 28mm; height: 112mm; background-size: cover; border-radius: 6mm 0 0 6mm; }
.cv3 .cv-date { position: absolute; left: 28mm; bottom: 14mm; margin: 0; color: #555; }
`;
