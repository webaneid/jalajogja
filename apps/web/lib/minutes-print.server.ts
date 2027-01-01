import "server-only";
// Kop, footer, huruf, dan margin notulen mengikuti pengaturan Surat.
import { createTenantDb, getSettings } from "@jalajogja/db";
import { pageSettings } from "@/lib/page-settings";
import { frozenFonts } from "@/lib/fonts";
import { safeHexColor } from "@/lib/letter-safety";
import { buildDocumentHtml } from "@/lib/document-page";
import { documentBodyCss } from "@/lib/document-style";
import { SIGNATURE_CSS } from "@/lib/letter-signature-layout";
import { imageRatio } from "@/lib/letter-pdf.server";
import { escapeHtml } from "@/lib/letter-parts";
import { renderBody } from "@/lib/letter-render";
import type { Node } from "@/lib/minutes";
import { minutesBodyCss, minutesDoc, minutesSignatureHtml, textKopHtml, type MinutesView, type MinutesSignatures } from "@/lib/minutes-doc";

export const KOP_CSS = `
  .kop-text { text-align: center; }
  .kop-garis { border-bottom: 3px solid #000; margin-top: 4px; }
  .org-name { font-family: var(--doc-heading, inherit); font-size: 16pt; text-transform: uppercase; letter-spacing: .5px; }
  .org-detail { font-size: 10pt; margin-top: 2px; }
`;

/** Notulen yang sudah ditandatangani tetap memakai font saat ditandatangani. */
export const signedFonts = (stored: unknown, signed: MinutesSignatures) =>
  Object.values(signed).some(Boolean) ? frozenFonts(stored) : null;

export async function minutesPageSettings(slug: string, tenantName: string) {
  const tenant = createTenantDb(slug);
  const [general, contact, display] = await Promise.all([getSettings(tenant, "general"), getSettings(tenant, "contact"), getSettings(tenant, "display")]);
  return {
    ...pageSettings(general, display),
    color: safeHexColor(typeof display["primary_color"] === "string" ? display["primary_color"] : "#166534"),
    org: {
      name: (general["site_name"] as string | undefined) || tenantName,
      address: (contact.contact_address as { detail?: string } | undefined)?.detail ?? "",
      phone: (contact.contact_phone as string | undefined) ?? "",
      email: (contact.contact_email as string | undefined) ?? "",
    },
  };
}

/** Isi notulen untuk PDF: perender bersama tidak membaca lebar kolom, jadi ditambahkan di sini. */
export function notulenBodyHtml(doc: string) {
  const nodes = (JSON.parse(doc) as Node).content ?? [];
  return nodes.map((node) => {
    const html = renderBody(JSON.stringify({ type: "doc", content: [node] }), { document: true });
    const sizes = String(node.attrs?.columnSize ?? "").split(",").map(Number).filter((n) => n > 0 && n <= 100);
    if (node.type !== "table" || !sizes.length) return html;
    const cols = `<colgroup>${sizes.map((n) => `<col style="width:${n}%">`).join("")}</colgroup>`;
    // Baris judul jadi thead supaya terulang di halaman berikutnya
    return html.replace(/<table>(<tr><th[\s\S]*?<\/tr>)?/, (_, head: string | undefined) =>
      `<table style="table-layout:fixed">${cols}${head ? `<thead>${head}</thead>` : ""}`);
  }).join("");
}

export async function minutesPrintHtml(slug: string, tenantName: string, row: MinutesView, signed: MinutesSignatures = {}) {
  const s = await minutesPageSettings(slug, tenantName);
  const fonts = signedFonts(row.docFonts, signed) ?? s.fonts;
  return {
    paper: s.paper,
    html: buildDocumentHtml({
      paper: s.paper, margins: s.margins,
      title: escapeHtml(`Notulen - ${row.title}`),
      css: `* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        body { font-family: var(--doc-body); font-size: 11pt; line-height: 13.5pt; }
        ${KOP_CSS}${documentBodyCss(".body-notulen", fonts)}
        .body-notulen { margin-top: 20px; }${minutesBodyCss(".body-notulen", s.color)}${SIGNATURE_CSS}`,
      header: { html: s.headerUrl ? `<img src="${s.headerUrl}" alt="">` : textKopHtml(s.org), bleed: !!s.headerUrl, gap: s.headerGap },
      footer: s.footerUrl ? { src: s.footerUrl, gap: s.footerGap, ratio: (await imageRatio(s.footerUrl)) || 0.1 } : null,
      content: `<div class="body-notulen">${notulenBodyHtml(minutesDoc(row, s.org.name))}</div>${minutesSignatureHtml(row, signed)}`,
    }),
  };
}
