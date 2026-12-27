// Bagian surat di atas isi (tanggal, identitas, tujuan) — satu sumber untuk PDF (`letter-html`) dan editor.
import { ID_MONTHS, formatHijri } from "./letter-date";

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatLetterDate(
  letterDate: Date,
  format: "masehi" | "masehi_hijri",
  orgCity: string,
  hijriOffset = 0
): string {
  const dd   = letterDate.getDate();
  const mm   = letterDate.getMonth();
  const yyyy = letterDate.getFullYear();
  const masehiStr = `${dd} ${ID_MONTHS[mm]} ${yyyy}`;
  const prefix = orgCity ? `${orgCity}, ` : "";

  if (format === "masehi") {
    return `${prefix}${masehiStr}`;
  }

  // masehi_hijri — hasilkan dua baris HTML: Masehi di atas, Hijriah di bawah
  const hijriLine = formatHijri(letterDate, hijriOffset);
  return `${prefix}${masehiStr} M<br><hr style="border:none;border-top:0.5px solid currentColor;opacity:0.4;margin:2px 0;">${hijriLine}`;
}

// ── Identitas Surat ──────────────────────────────────────────────────────────

type IdentitasParams = {
  identitasLayout: "layout1" | "layout2" | "layout3";
  dateFormat:      "masehi" | "masehi_hijri";
  letterNumber:    string | null;
  subject:         string;
  attachmentLabel: string | null;
  showLampiran:    boolean;
  letterDate:      Date;
  orgCity:         string;
  letterTypeName:  string;
  hijriOffset:     number;
};

export function renderIdentitasSurat(p: IdentitasParams): string {
  const dateHtml = formatLetterDate(p.letterDate, p.dateFormat, p.orgCity, p.hijriOffset);

  if (p.identitasLayout === "layout3") {
    // Terpusat — nama jenis surat besar + nomor. Tanggal di bawah TTD.
    return `
      <div class="identitas-layout3">
        <p class="identitas-jenis">${escapeHtml(p.letterTypeName).toUpperCase()}</p>
        ${p.letterNumber ? `<p class="identitas-nomor">Nomor: ${escapeHtml(p.letterNumber)}</p>` : ""}
      </div>`;
  }

  const rows: string[] = [];
  if (p.letterNumber) {
    rows.push(`<tr><td class="id-label">Nomor</td><td class="id-sep">:</td><td>${escapeHtml(p.letterNumber)}</td></tr>`);
  }
  if (p.showLampiran) {
    rows.push(`<tr><td class="id-label">Lampiran</td><td class="id-sep">:</td><td>${escapeHtml(p.attachmentLabel || "—")}</td></tr>`);
  }
  rows.push(`<tr><td class="id-label">Hal</td><td class="id-sep">:</td><td>${escapeHtml(p.subject)}</td></tr>`);

  const identitasTable = `<table class="id-table">${rows.join("")}</table>`;
  const dateDiv = `<div class="id-tanggal">${dateHtml}</div>`;

  if (p.identitasLayout === "layout1") {
    // Dua kolom: identitas kiri, tanggal kanan sejajar baris pertama
    return `
      <div class="identitas-layout1">
        <div class="id-kiri">${identitasTable}</div>
        <div class="id-kanan">${dateDiv}</div>
      </div>`;
  }

  // Layout 2: identitas kiri, tanggal kanan — sejajar (sama level dengan baris Nomor)
  return `
    <div class="identitas-layout2">
      <div class="id-kiri">${identitasTable}</div>
      <div class="id-kanan">${dateDiv}</div>
    </div>`;
}

// ── Tujuan Surat ─────────────────────────────────────────────────────────────

export function renderTujuanSurat(
  recipientName:         string | null,
  recipientTitle:        string | null,
  recipientOrganization: string | null,
  showTujuan:            boolean
): string {
  if (!showTujuan || !recipientName?.trim()) return "";

  // Tampilkan organisasi hanya jika tidak sudah tercakup di name atau title
  // Contoh: title "Anggota PC IKPM Jogjakarta" + org "PC IKPM Jogjakarta" → skip org
  const normName  = (recipientName         ?? "").trim().toLowerCase();
  const normTitle = (recipientTitle        ?? "").trim().toLowerCase();
  const normOrg   = (recipientOrganization ?? "").trim().toLowerCase();
  const orgLine   = normOrg
    && normOrg !== normName
    && !normTitle.includes(normOrg)
    ? recipientOrganization
    : null;

  const lines = [
    "Kepada Yth.",
    recipientName,
    recipientTitle || null,
    orgLine,
    "di Tempat",
  ].filter((l): l is string => !!l);

  // recipientName (baris ke-2 setelah "Kepada Yth.") di-bold
  return `<div class="tujuan-surat">${lines.map((l, i) =>
    i === 1 ? `<p><strong>${escapeHtml(l)}</strong></p>` : `<p>${escapeHtml(l)}</p>`
  ).join("")}</div>`;
}

export const LETTER_PARTS_CSS = `
    /* Identitas Surat */
    /* Layout 1 — dua kolom */
    .identitas-layout1 {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-top: 16px;
    }
    .id-kiri  { flex: 1; }
    .id-kanan { text-align: right; white-space: nowrap; }
    .id-tanggal { font-size: 11pt; }

    /* Layout 2 — identitas kiri, tanggal kanan sejajar */
    .identitas-layout2 {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-top: 16px;
    }

    /* Layout 3 — terpusat */
    .identitas-layout3 { text-align: center; margin-top: 16px; }
    .identitas-jenis   { font-size: 14pt; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; }
    .identitas-nomor   { font-size: 11pt; margin-top: 4px; }

    /* Tabel identitas (Layout 1 & 2) */
    .id-table    { border-collapse: collapse; font-size: 11pt; }
    .id-label    { width: 80px; vertical-align: top; }
    .id-sep      { width: 14px; vertical-align: top; }

    /* Tujuan Surat */
    .tujuan-surat { margin-top: 20px; font-size: 11pt; line-height: 13.5pt; }

`;

/** Kop teks (bila tenant tidak punya gambar kop). */
export function renderTextKop(name: string, address: string, phone: string, email: string): string {
  return `<div class="kop-surat kop-text">
        <h1 class="org-name">${escapeHtml(name)}</h1>
        ${address ? `<p class="org-detail">${escapeHtml(address)}</p>` : ""}
        ${phone || email ? `<p class="org-detail">${[phone, email].filter(Boolean).map(escapeHtml).join(" | ")}</p>` : ""}
        <div class="kop-garis"></div>
       </div>`;
}
