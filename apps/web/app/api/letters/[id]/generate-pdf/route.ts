export const dynamic = "force-dynamic";
// POST /api/letters/[id]/generate-pdf?slug={slug}
// Generate PDF surat via Playwright → bucket privat → update letters.pdf_url

import { recipientData } from "@/lib/letter-recipient.server";
import { RECIPIENT_MARK } from "@/lib/letter-consent";
import { buildVerifyUrl, generateQrDataUrl } from "@/lib/qr-code";
import { tenantQrColor } from "@/lib/qr-color.server";
import { canWrite, hasReadAccess } from "@/lib/permissions";
import { NextRequest, NextResponse } from "next/server";
import { createTenantDb, db, getSettings, members, tenants } from "@jalajogja/db";
import { refRegencies } from "@jalajogja/db";
import { eq, inArray } from "drizzle-orm"; // inArray masih dipakai untuk officer/member lookups
import { getTenantAccess } from "@/lib/tenant";
import { buildLetterHtml } from "@/lib/letter-html";
import { documentFonts, frozenFonts } from "@/lib/fonts";
import { renderLetterPdf, imageRatio, PdfBusyError } from "@/lib/letter-pdf.server";
import { canSeeLetter } from "@/lib/letter-access.server";
import { letterPdfKey, signatureSourceId, assignedSigners } from "@/lib/letter-content.server";
import { uploadPrivate, ensurePrivateBucket, deleteLegacyLetterPdf } from "@/lib/minio";

// Default styling untuk PDF jika letter_config belum diatur
const DEFAULT_LETTER_CONFIG_FULL = {
  margin_top:    20,
  margin_right:  20,
  margin_bottom: 20,
  margin_left:   25,
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: letterId } = await params;
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug");

  if (!slug) {
    return NextResponse.json({ error: "slug diperlukan" }, { status: 400 });
  }

  // Auth check
  const access = await getTenantAccess(slug);
  if (!access) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasReadAccess(access.tenantUser, "surat") && !canWrite(access.tenantUser, "surat")) return Response.json({ error: "Akses ditolak." }, { status: 403 });

  const tenantClient            = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  try {

  // Fetch surat
  const [letter] = await tenantDb
    .select()
    .from(schema.letters)
    .where(eq(schema.letters.id, letterId))
    .limit(1);

  if (!letter) {
    return NextResponse.json({ error: "Surat tidak ditemukan" }, { status: 404 });
  }
  // Data Lama hanya dokumentasi — dokumennya diunggah, bukan dibuat aplikasi
  if (letter.isArchive) return NextResponse.json({ error: "Data Lama tidak bisa dibuatkan PDF." }, { status: 400 });
  // Peran "Sendiri": hanya surat yang boleh ia lihat
  if (!(await canSeeLetter(tenantClient, access, letterId))) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  // Fetch settings general (letter_config, primary_color) dan display sekaligus
  const [generalSettingsRaw, displaySettings] = await Promise.all([
    getSettings(tenantClient, "general"),
    getSettings(tenantClient, "display"),
  ]);

  const primaryColor = typeof displaySettings["primary_color"] === "string"
    ? displaySettings["primary_color"]
    : "#2563eb"; // fallback = warna default UI jika belum pernah disimpan
  const rawLetterConfig = (generalSettingsRaw["letter_config"] as {
    header_image_url?: string | null;
    footer_image_url?: string | null;
    header_gap?:       number;
    footer_gap?:       number;
    paper_size?:       string;
    margin_top?:       number;
    margin_right?:     number;
    margin_bottom?:    number;
    margin_left?:      number;
    letter_city?:      string | null;
  } | undefined) ?? {};

  const template = {
    fonts:          documentFonts(generalSettingsRaw, displaySettings),
    marginTop:      rawLetterConfig.margin_top     ?? DEFAULT_LETTER_CONFIG_FULL.margin_top,
    marginRight:    rawLetterConfig.margin_right   ?? DEFAULT_LETTER_CONFIG_FULL.margin_right,
    marginBottom:   rawLetterConfig.margin_bottom  ?? DEFAULT_LETTER_CONFIG_FULL.margin_bottom,
    marginLeft:     rawLetterConfig.margin_left    ?? DEFAULT_LETTER_CONFIG_FULL.margin_left,
    headerImageUrl: rawLetterConfig.header_image_url ?? null,
    footerImageUrl: rawLetterConfig.footer_image_url ?? null,
    headerGap:      rawLetterConfig.header_gap,
    footerGap:      rawLetterConfig.footer_gap,
    footerRatio:    await imageRatio(rawLetterConfig.footer_image_url),
    paperSize: ((rawLetterConfig.paper_size ?? letter.paperSize ?? "A4")) as "A4" | "F4" | "Letter",
  };

  // Fetch settings org (nama, alamat, telepon, email) + contact settings
  const [orgSettings, tenantRow] = await Promise.all([
    getSettings(tenantClient, "contact"),
    db.select({ name: tenants.name }).from(tenants).where(eq(tenants.slug, slug)).limit(1)
      .then((r) => r[0]),
  ]);

  // Paksa ke string — JSONB settings bisa mengembalikan tipe apapun di runtime
  const toStr = (v: unknown): string => (typeof v === "string" ? v : (v == null ? "" : String(v)));

  const orgName    = toStr((generalSettingsRaw["site_name"] as string | undefined) ?? tenantRow?.name);
  const orgAddress = toStr((orgSettings["contact_address"] as { detail?: string } | undefined)?.detail);
  const orgPhone   = toStr(orgSettings["contact_phone"]);
  const orgEmail   = toStr(orgSettings["contact_email"]);

  // Ambil kota untuk format tanggal surat
  // Prioritas: letter_config.letter_city (override) → kota dari settings kontak (fallback)
  let orgCity = rawLetterConfig.letter_city?.trim() ?? "";
  if (!orgCity) {
    const contactAddress = orgSettings["contact_address"] as {
      detail?: string; regencyId?: number;
    } | undefined;
    if (contactAddress?.regencyId) {
      const [regRow] = await db
        .select({ name: refRegencies.name, type: refRegencies.type })
        .from(refRegencies)
        .where(eq(refRegencies.id, contactAddress.regencyId))
        .limit(1);
      if (regRow) {
        // Hilangkan prefix "Kabupaten " atau "Kota " sesuai type
        const prefix = regRow.type === "kota" ? /^Kota\s+/i : /^Kabupaten\s+/i;
        orgCity = regRow.name.replace(prefix, "").trim();
      }
    }
  }

  // Fetch letterType untuk identitas layout + format tanggal + nama jenis surat
  const letterTypeData = letter.typeId
    ? await tenantDb
        .select({
          name:            tenantClient.schema.letterTypes.name,
          identitasLayout: tenantClient.schema.letterTypes.identitasLayout,
          showLampiran:    tenantClient.schema.letterTypes.showLampiran,
          dateFormat:      tenantClient.schema.letterTypes.dateFormat,
        })
        .from(tenantClient.schema.letterTypes)
        .where(eq(tenantClient.schema.letterTypes.id, letter.typeId))
        .limit(1)
        .then((r) => r[0] ?? null)
    : null;

  // Letter config — format tanggal global + hijri offset
  const rawLetterConfigFull = generalSettingsRaw["letter_config"] as {
    date_format?:  string;
    hijri_offset?: number;
  } | undefined ?? {};

  // dateFormat: per jenis surat > global default > fallback "masehi"
  const globalDateFormat = (rawLetterConfigFull.date_format ?? "masehi") as "masehi" | "masehi_hijri";
  const dateFormat = (letterTypeData?.dateFormat as "masehi" | "masehi_hijri" | null) ?? globalDateFormat;
  const hijriOffset = Number(rawLetterConfigFull.hijri_offset ?? 0);

  const identitasLayout = (letterTypeData?.identitasLayout ?? "layout1") as "layout1" | "layout2" | "layout3";
  const showLampiran    = letterTypeData?.showLampiran ?? true;
  const letterTypeName  = letterTypeData?.name ?? "";

  // Fetch signatures + signer info
  // Salinan per penerima memakai tanda tangan (dan tata letaknya) dari surat induk
  const sourceId = await signatureSourceId(tenantDb, schema, letterId);
  const [source] = sourceId === letterId ? [letter]
    : await tenantDb.select().from(schema.letters).where(eq(schema.letters.id, sourceId)).limit(1);
  const rawSigs = await tenantDb
    .select()
    .from(schema.letterSignatures)
    .where(eq(schema.letterSignatures.letterId, sourceId));

  let signers: Array<{
    name: string; position: string; division: string | null;
    role: string; signedAt: Date; verificationHash: string; slug: string;
    slotOrder: number; slotSection: "main" | "witnesses"; copyId?: string;
  }> = [];

  if (rawSigs.length > 0) {
    // Fetch officers
    const officerIds = rawSigs.map((s) => s.officerId);
    const officers = await tenantDb
      .select({
        id:         schema.officers.id,
        memberId:   schema.officers.memberId,
        position:   schema.officers.position,
        divisionId: schema.officers.divisionId,
      })
      .from(schema.officers)
      .where(inArray(schema.officers.id, officerIds));

    const memberIds = officers.map((o) => o.memberId);
    const memberRows = memberIds.length > 0
      ? await db.select({ id: members.id, name: members.name }).from(members).where(inArray(members.id, memberIds))
      : [];
    const memberMap = new Map(memberRows.map((m) => [m.id, m.name]));

    const divisionIds = officers.map((o) => o.divisionId).filter((x): x is string => !!x);
    const divisionRows = divisionIds.length > 0
      ? await tenantDb.select({ id: schema.divisions.id, name: schema.divisions.name })
          .from(schema.divisions).where(inArray(schema.divisions.id, divisionIds))
      : [];
    const divisionMap = new Map(divisionRows.map((d) => [d.id, d.name]));

    // Hanya render slot yang sudah TTD (signedAt + verificationHash tidak null)
    // Sort by slotOrder agar urutan kiri/kanan sesuai layout yang dikonfigurasi admin
    signers = rawSigs
      .filter((s) => s.signedAt !== null && s.verificationHash !== null)
      .sort((a, b) => a.slotOrder - b.slotOrder)
      .map((s) => {
        const off = officers.find((o) => o.id === s.officerId);
        return {
          name:             off ? (memberMap.get(off.memberId) ?? "—") : "—",
          position:         off?.position ?? "—",
          division:         off?.divisionId ? (divisionMap.get(off.divisionId) ?? null) : null,
          role:             s.role,
          signedAt:         s.signedAt as Date,
          verificationHash: s.verificationHash as string,
          slug,
          slotOrder:        s.slotOrder,
          slotSection:      s.slotSection as "main" | "witnesses",
          copyId:           sourceId === letterId ? undefined : letterId,
        };
      });
  }

  // Data penerima dari database + tanda tangan penerima (bila surat memintanya)
  const recipient = await recipientData(slug, tenantClient, letter);
  let recipientSign: import("@/lib/letter-consent").RecipientSignature | null = null;
  if (letter.body?.includes(RECIPIENT_MARK)) {
    const [c] = await tenantDb.select().from(schema.letterConsents).where(eq(schema.letterConsents.letterId, letterId)).limit(1);
    recipientSign = {
      name: recipient.name, answer: c?.answer ?? null, answeredAt: c?.answeredAt ?? null, signaturePng: c?.signaturePng ?? null,
      qrDataUrl: c?.verificationHash ? await generateQrDataUrl(buildVerifyUrl(slug, c.verificationHash), await tenantQrColor(slug)) : null,
    };
  }

  // Surat yang sudah ditandatangani tetap memakai font saat ditandatangani
  if (signers.length || recipientSign?.answeredAt) {
    template.fonts = frozenFonts((source ?? letter).docFonts) ?? template.fonts;
  }

  // Build HTML
  const html = await buildLetterHtml({
    letterNumber:    letter.letterNumber ?? null,
    letterDate:      letter.letterDate,
    subject:         letter.subject,
    sender:          letter.sender,
    recipient:       letter.recipient,
    recipientData:   recipient,
    body:            letter.body,
    template,
    signers,
    varSigners:      await assignedSigners(tenantClient, sourceId),
    recipientSign,
    orgName,
    orgAddress,
    orgPhone,
    orgEmail,
    // Identitas surat
    identitasLayout,
    dateFormat,
    attachmentLabel: (letter as { attachmentLabel?: string | null }).attachmentLabel ?? null,
    showLampiran,
    letterTypeName,
    orgCity,
    hijriOffset,
    // Layout TTD
    signatureLayout: ((source ?? letter).signatureLayout ?? "double") as import("@/lib/letter-signature-layout").SignatureLayout,
    primaryColor,
  });

  // Playwright → PDF → bucket PRIVAT, satu berkas per surat (ditimpa)
  const pdfBuffer = await renderLetterPdf(html, template.paperSize);
  await ensurePrivateBucket(slug);
  await uploadPrivate(slug, letterPdfKey(letterId), pdfBuffer, "application/pdf");

  // Berkas publik peninggalan cara lama ikut dibuang
  await deleteLegacyLetterPdf(slug, letter.pdfUrl);

  const pdfUrl = `/api/letters/${letterId}/pdf?slug=${encodeURIComponent(slug)}`;
  await tenantDb
    .update(schema.letters)
    .set({ pdfUrl, pdfGeneratedAt: new Date() })
    .where(eq(schema.letters.id, letterId));

  // Kembalikan URL PDF
    return NextResponse.json({ success: true, pdfUrl }, { status: 200 });

  } catch (err) {
    console.error("[generate-pdf] ERROR:", err);
    return NextResponse.json(
      { error: err instanceof PdfBusyError ? "Server sedang sibuk membuat PDF. Coba lagi sebentar." : "Gagal membuat PDF." },
      { status: err instanceof PdfBusyError ? 503 : 500 },
    );
  }
}
