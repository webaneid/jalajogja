// Builder HTML surat untuk Playwright PDF
// Menghasilkan HTML lengkap: kop surat, identitas, tujuan, isi, penandatangan + QR

import { OFFICER_MARK, RECIPIENT_MARK, recipientSignatureHtml, replaceMark, type RecipientSignature } from "./letter-consent";
import { renderBody } from "./letter-render";
import { documentBodyCss, type Paper } from "./document-style";
import { escapeHtml, renderIdentitasSurat, renderTujuanSurat, LETTER_PARTS_CSS } from "./letter-parts";
import { buildDocumentHtml } from "./document-page";
import { safeFont, safeMargin, safeImageUrl, safeHexColor } from "./letter-safety";
import { resolveMergeFields, buildMergeContext } from "./letter-merge";
import { generateQrDataUrl, buildVerifyUrl } from "./qr-code";
import {
  renderSignatureBlockHtml,
  SIGNATURE_CSS,
  type SignatureLayout,
  type SignatureSlot,
} from "./letter-signature-layout";

import { ID_MONTHS, formatHijri } from "./letter-date";

// ── Helpers tanggal ──────────────────────────────────────────────────────────

// Lebar kertas tepat per ukuran (presisi sesuai standar cetak)
// A4     : 210mm lebar, tinggi menyesuaikan konten
// F4     : 215mm lebar (Folio Indonesia), tinggi 330mm
// Letter : 215.9mm lebar (8.5"), tinggi 279.4mm (11")

type TemplateConfig = {
  bodyFont:       string;
  marginTop:      number;
  marginRight:    number;
  marginBottom:   number;
  marginLeft:     number;
  headerImageUrl: string | null;
  footerImageUrl: string | null;
  headerGap?:     number;   // mm, jarak kop gambar ke isi
  footerGap?:     number;   // mm, jarak isi ke footer
  footerRatio?:   number;   // tinggi/lebar gambar footer
  paperSize:      "A4" | "F4" | "Letter";
};

type SignerInfo = {
  name:             string;
  position:         string;
  division:         string | null;
  role:             string;
  signedAt:         Date;
  verificationHash: string;
  copyId?:          string;   // salinan per penerima yang memakai tanda tangan induk
  slug:             string;
  slotOrder:        number;
  slotSection:      "main" | "witnesses";
};

type RecipientData = {
  title:        string;
  organization: string;
  address:      string;
  phone:        string;
  email:        string;
  number?:      string;
  nik?:         string;
  alumni?:      string;
  stambuk?:     string;
  birth_place?: string;
  birth_date?:  string;
  gender?:      string;
  vars?:        Record<string, string>;
};

type LetterHtmlParams = {
  letterNumber:    string | null;
  letterDate:      string;   // ISO date string dari DB
  subject:         string;
  sender:          string;
  recipient:       string;
  recipientData?:  RecipientData;
  body:            string | null;
  template:        TemplateConfig;
  signers:         SignerInfo[];
  varSigners?:     { name: string; position: string; division: string }[];   // nilai {{signer.*}}
  recipientSign?:  RecipientSignature | null;   // tempat {{ttd.penerima}}
  orgName:         string;
  orgAddress:      string;
  orgPhone:        string;
  orgEmail:        string;
  // Identitas Surat
  identitasLayout:  "layout1" | "layout2" | "layout3";
  dateFormat:       "masehi" | "masehi_hijri";
  attachmentLabel:  string | null;
  showLampiran:     boolean;
  letterTypeName:   string;
  orgCity:          string;   // kota dari settings.contact_address (regency name)
  hijriOffset:      number;
  // Layout TTD — dari letters.signature_layout
  signatureLayout: SignatureLayout;
  // Warna primary dari settings.display (untuk QR barcode)
  primaryColor?:   string;
};

// ROLE_LABELS dipindah ke lib/letter-signature-layout.ts (SIGNER_ROLE_LABELS)

// Konversi paper size ke dimensi Playwright — presisi lebar per standar cetak
export function paperFormat(size: string): { format?: string; width?: string; height?: string } {
  // F4 / Folio Indonesia: 215mm × 330mm (bukan A4 210mm)
  if (size === "F4") return { width: "215mm", height: "330mm" };
  // Letter US: 215.9mm × 279.4mm — Playwright sudah tahu dimensinya
  if (size === "Letter") return { format: "Letter" };
  // A4: 210mm × 297mm — default
  return { format: "A4" };
}

// Build full HTML surat — siap dirender Playwright
export async function buildLetterHtml(params: LetterHtmlParams): Promise<string> {
  const {
    signers, orgName, orgAddress, orgPhone, orgEmail,
    identitasLayout, dateFormat, attachmentLabel, showLampiran,
    letterTypeName, hijriOffset,
  } = params;
  const primaryColor = safeHexColor(params.primaryColor);
  const orgCity = escapeHtml(params.orgCity);   // ditempel mentah oleh formatLetterDate
  const template = {
    ...params.template,
    bodyFont:       safeFont(params.template.bodyFont),
    marginTop:      safeMargin(params.template.marginTop, 20),
    marginRight:    safeMargin(params.template.marginRight, 20),
    marginBottom:   safeMargin(params.template.marginBottom, 20),
    marginLeft:     safeMargin(params.template.marginLeft, 25),
    headerImageUrl: safeImageUrl(params.template.headerImageUrl),
    footerImageUrl: safeImageUrl(params.template.footerImageUrl),
  };

  // Parse letterDate dari ISO string ke Date object untuk kalkulasi format
  const letterDateObj = params.letterDate ? new Date(params.letterDate) : new Date();

  const mergeCtx = buildMergeContext({
    orgName,
    orgAddress,
    orgPhone,
    orgEmail,
    letterNumber: params.letterNumber ?? "",
    letterDate:   params.letterDate,
    subject:      params.subject,
    sender:       params.sender,
    recipient:    params.recipient,
    signers: params.varSigners ?? signers.map((s) => ({
      name:     s.name,
      position: s.position,
      division: s.division ?? "",
    })),
    recipientData: {
      name:         params.recipient,
      title:        params.recipientData?.title        ?? "",
      organization: params.recipientData?.organization ?? "",
      address:      params.recipientData?.address      ?? "",
      phone:        params.recipientData?.phone        ?? "",
      email:        params.recipientData?.email        ?? "",
      number:       params.recipientData?.number       ?? "",
      nik:          params.recipientData?.nik          ?? "",
      alumni:       params.recipientData?.alumni       ?? "",
      stambuk:      params.recipientData?.stambuk      ?? "",
      birth_place:  params.recipientData?.birth_place  ?? "",
      birth_date:   params.recipientData?.birth_date   ?? "",
      gender:       params.recipientData?.gender       ?? "",
      vars:         params.recipientData?.vars,
    },
  });

  const resolvedBody = resolveMergeFields(params.body ?? "", mergeCtx, hijriOffset);
  const bodyHtml     = renderBody(resolvedBody, { document: true });

  // Generate QR untuk setiap penandatangan — warna sesuai primary color tenant
  const qrColor = primaryColor;
  const signersWithQr = await Promise.all(
    signers.map(async (s) => {
      const verifyUrl = buildVerifyUrl(s.slug, s.verificationHash, s.copyId);
      const qrDataUrl = await generateQrDataUrl(verifyUrl, qrColor);
      return { ...s, qrDataUrl, verifyUrl };
    })
  );

  const mt = template.marginTop;
  const mr = template.marginRight;
  const mb = template.marginBottom;
  const ml = template.marginLeft;

  // Kop surat — tampil di bagian atas halaman pertama
  // Jika ada header image: TIDAK ada kop-garis — gambar biasanya sudah punya garis sendiri
  // Jika hanya teks: kop-garis tetap ada sebagai pemisah
  const headerSection = template.headerImageUrl
    ? `<img src="${template.headerImageUrl}" alt="Kop Surat" />`
    : `<div class="kop-surat kop-text">
        <h1 class="org-name">${escapeHtml(orgName)}</h1>
        ${orgAddress ? `<p class="org-detail">${escapeHtml(orgAddress)}</p>` : ""}
        ${orgPhone || orgEmail ? `<p class="org-detail">${[orgPhone, orgEmail].filter(Boolean).map(escapeHtml).join(" | ")}</p>` : ""}
        <div class="kop-garis"></div>
       </div>`;

  // Identitas surat (Layout 1/2/3) + Tujuan surat
  const identitasHtml = renderIdentitasSurat({
    identitasLayout,
    dateFormat,
    letterNumber:    params.letterNumber,
    subject:         params.subject,
    attachmentLabel: attachmentLabel,
    showLampiran,
    letterDate:      letterDateObj,
    orgCity,
    letterTypeName,
    hijriOffset,
  });

  // Layout 3 tidak menampilkan tujuan surat
  const tujuanHtml = renderTujuanSurat(
    params.recipient || null,
    params.recipientData?.title        || null,
    params.recipientData?.organization || null,
    identitasLayout !== "layout3"
  );

  // Konversi signers ke SignatureSlot[] untuk renderSignatureBlockHtml (Layer 1)
  // Jabatan dilengkapi nama tenant agar tampil lengkap di surat resmi, misal:
  // "Ketua 1" → "Ketua 1 IKPM Cabang DI Yogyakarta"
  const signatureSlots: (SignatureSlot & { qrDataUrl: string | null }) [] = signersWithQr.map((s) => ({
    id:           null,
    order:        s.slotOrder,
    section:      s.slotSection,
    officerId:    null,
    officerName:  s.name,
    position:     s.position && orgName ? `${s.position} ${orgName}` : (s.position ?? ""),
    division:     s.division,
    role:         s.role as "signer" | "approver" | "witness",
    signedAt:     s.signedAt,
    qrDataUrl:    s.qrDataUrl,
    verifyUrl:    s.verifyUrl,
    signingToken: null,
  }));

  // Tanggal TTD tidak ditampilkan di PDF — selalu off
  const signSection = renderSignatureBlockHtml(
    params.signatureLayout,
    signatureSlots,
    {
      showDate:    false,
      dateFormat:  params.dateFormat,
      hijriOffset: params.hijriOffset,
    }
  );

  // Font Google yang di-load via CDN — Playwright's Chromium tidak punya font ini sebagai sistem
  // System fonts (Times New Roman, Georgia, Arial) butuh fonts-liberation di VPS:
  //   sudo apt-get install -y fonts-liberation
  const GOOGLE_FONTS: Record<string, string> = {
    "Philosopher": "Philosopher:ital,wght@0,400;0,700;1,400;1,700",
    "Lora":        "Lora:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700",
    "Open Sans":   "Open+Sans:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700",
  };
  const googleFontParam = GOOGLE_FONTS[template.bodyFont];
  const googleFontLink = googleFontParam
    ? `<link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=${googleFontParam}&display=swap" rel="stylesheet">`
    : "";

  // Penanda tanda tangan di isi surat. Tanpa {{ttd.pengurus}}, tanda tangan pengurus tetap di akhir surat.
  const officerPlaced = bodyHtml.includes(OFFICER_MARK);
  let finalBody = officerPlaced ? replaceMark(bodyHtml, OFFICER_MARK, signSection) : bodyHtml;
  // Ada halaman lampiran: tanda tangan pengurus di atasnya (di luar gaya isi surat)
  const attachmentBreak = '<div data-lampiran style="break-after:page"></div>';
  const beforeAttachment = !officerPlaced && finalBody.includes(attachmentBreak);
  if (beforeAttachment) {
    finalBody = finalBody.replace(attachmentBreak, () => `</div>${signSection}${attachmentBreak}<div class="body-surat" style="margin-top:0">`);
  }
  finalBody = replaceMark(finalBody, RECIPIENT_MARK, params.recipientSign ? recipientSignatureHtml(params.recipientSign) : "");

  return buildDocumentHtml({
    paper:   template.paperSize as Paper,
    margins: { top: mt, right: mr, bottom: mb, left: ml },
    title:   escapeHtml(params.subject),
    headHtml: googleFontLink,
    css: `
    body {
      font-family: "${template.bodyFont}", "Times New Roman", serif;
      font-size: 11pt;
      line-height: 13.5pt;
    }

    /* Kop surat — inline, muncul sekali di atas halaman pertama */
    .kop-surat { margin-bottom: 8px; }
    .kop-garis { border-bottom: 3px solid #000; margin-top: 4px; }
    .kop-text  { text-align: center; }
    .org-name  { font-size: 16pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; }
    .org-detail { font-size: 10pt; margin-top: 2px; }

    ${LETTER_PARTS_CSS}
    /* Isi surat — satu sumber gaya dengan editor */
    ${documentBodyCss(".body-surat", template.bodyFont)}
    .body-surat { margin-top: 20px; }

    /* Penandatangan — dari letter-signature-layout.ts (Layer 1) */
    ${SIGNATURE_CSS}
  `,
    header: { html: headerSection, bleed: !!template.headerImageUrl, gap: safeMargin(template.headerGap, 6) },
    footer: template.footerImageUrl
      ? { src: template.footerImageUrl, gap: safeMargin(template.footerGap, 6), ratio: template.footerRatio || 0.1 }
      : null,
    content: `${identitasHtml}
  ${tujuanHtml}
  <div class="body-surat">${finalBody}</div>
  ${officerPlaced || beforeAttachment ? "" : signSection}
`,
  });
}

