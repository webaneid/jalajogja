import { createTenantDb, db, refRegencies } from "@jalajogja/db";
import { getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { LetterConfigClient } from "@/components/letters/letter-config-client";
import type { LetterConfig } from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { DEFAULT_LETTER_CONFIG } from "@/lib/letter-number";
import { brandFonts, documentFontChoice } from "@/lib/fonts";

const DEFAULT_CONFIG: LetterConfig = {
  header_image_url: null,
  footer_image_url: null,
  paper_size:      "A4",
  doc_heading_font: "",
  doc_body_font:    "",
  margin_top:      20,
  margin_right:    20,
  margin_bottom:   20,
  margin_left:     25,
  header_gap:      6,
  footer_gap:      6,
  number_format:   DEFAULT_LETTER_CONFIG.number_format,
  org_code:        DEFAULT_LETTER_CONFIG.org_code,
  number_padding:  DEFAULT_LETTER_CONFIG.number_padding,
  date_format:     "masehi",
  hijri_offset:    0,
  letter_city:     null,
};

export default async function LetterPengaturanPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  const tenantClient = createTenantDb(slug);

  const [generalSettings, displaySettings, contactSettings] = await Promise.all([
    getSettings(tenantClient, "general"),
    getSettings(tenantClient, "display"),
    getSettings(tenantClient, "contact"),
  ]);

  const raw = (generalSettings["letter_config"] as Partial<LetterConfig> | undefined) ?? {};

  const fontChoice = documentFontChoice(raw as Record<string, unknown>);

  const config: LetterConfig = {
    header_image_url: raw.header_image_url ?? null,
    footer_image_url: raw.footer_image_url ?? null,
    paper_size:      raw.paper_size      ?? DEFAULT_CONFIG.paper_size,
    doc_heading_font: fontChoice.heading,
    doc_body_font:    fontChoice.body,
    margin_top:      raw.margin_top      ?? DEFAULT_CONFIG.margin_top,
    margin_right:    raw.margin_right    ?? DEFAULT_CONFIG.margin_right,
    margin_bottom:   raw.margin_bottom   ?? DEFAULT_CONFIG.margin_bottom,
    margin_left:     raw.margin_left     ?? DEFAULT_CONFIG.margin_left,
    header_gap:      raw.header_gap      ?? DEFAULT_CONFIG.header_gap,
    footer_gap:      raw.footer_gap      ?? DEFAULT_CONFIG.footer_gap,
    number_format:   raw.number_format   ?? DEFAULT_CONFIG.number_format,
    org_code:        raw.org_code        ?? DEFAULT_CONFIG.org_code,
    number_padding:  raw.number_padding  ?? DEFAULT_CONFIG.number_padding,
    date_format:     raw.date_format     ?? DEFAULT_CONFIG.date_format,
    hijri_offset:    raw.hijri_offset    ?? DEFAULT_CONFIG.hijri_offset,
    letter_city:     raw.letter_city     ?? null,
  };

  // Ambil nama kota dari kontak untuk ditampilkan sebagai placeholder hint
  const contactAddress = contactSettings["contact_address"] as {
    regencyId?: number;
  } | undefined;
  let contactCity = "";
  if (contactAddress?.regencyId) {
    const [regRow] = await db
      .select({ name: refRegencies.name, type: refRegencies.type })
      .from(refRegencies)
      .where(eq(refRegencies.id, contactAddress.regencyId))
      .limit(1);
    if (regRow) {
      const prefix = regRow.type === "kota" ? /^Kota\s+/i : /^Kabupaten\s+/i;
      contactCity = regRow.name.replace(prefix, "").trim();
    }
  }

  const isAdmin = canEdit(access.tenantUser, "surat");

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold">Pengaturan Surat</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Kop surat, format nomor, dan tampilan PDF
        </p>
      </div>

      <LetterConfigClient
        slug={slug}
        initialConfig={config}
        isAdmin={isAdmin}
        contactCity={contactCity}
        brand={brandFonts(displaySettings)}
      />
    </div>
  );
}
