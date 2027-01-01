// SATU-SATUNYA daftar font: website, editor, PDF, dan pilihan di pengaturan. docs/rencana-font-brand.md
// Berkas ada di public/fonts (latin, OFL). Jangan membuat daftar font lain di tempat lain.

const FULL = ["400", "500", "600", "700", "800", "400-italic", "700-italic"];

type FontDef = { file?: string; faces?: string[]; generic: "sans-serif" | "serif" }; // tanpa `file` = font sistem

export const FONTS: Record<string, FontDef> = {
  "Inter":             { file: "inter", faces: FULL, generic: "sans-serif" },
  "Montserrat":        { file: "montserrat", faces: FULL, generic: "sans-serif" },
  "Plus Jakarta Sans": { file: "plus-jakarta-sans", faces: FULL, generic: "sans-serif" },
  "Albert Sans":       { file: "albert-sans", faces: FULL, generic: "sans-serif" },
  "DM Sans":           { file: "dm-sans", faces: FULL, generic: "sans-serif" },
  "Geist":             { file: "geist-sans", faces: FULL, generic: "sans-serif" },
  "Nunito":            { file: "nunito", faces: FULL, generic: "sans-serif" },
  "Poppins":           { file: "poppins", faces: FULL, generic: "sans-serif" },
  "Open Sans":         { file: "open-sans", faces: FULL, generic: "sans-serif" },
  "Lora":              { file: "lora", faces: FULL.filter((f) => f !== "800"), generic: "serif" },
  "Philosopher":       { file: "philosopher", faces: ["400", "700", "400-italic", "700-italic"], generic: "sans-serif" },
  "Times New Roman":   { generic: "serif" },
  "Georgia":           { generic: "serif" },
  "Arial":             { generic: "sans-serif" },
};

export const DEFAULT_FONT = "Inter";
export const FONT_OPTIONS = Object.keys(FONTS).map((name) => ({ value: name, label: name === DEFAULT_FONT ? `${name} (bawaan)` : name }));

/** Pasangan font judul dan teks. */
export type FontPair = { heading: string; body: string };

const known = (v: unknown): string | null => (typeof v === "string" && Object.hasOwn(FONTS, v) ? v : null);

export const fontStack = (name: string) => {
  const font = known(name) ?? DEFAULT_FONT;
  return `"${font}", ${FONTS[font].generic === "serif" ? '"Times New Roman", serif' : "Arial, sans-serif"}`;
};

/** @font-face HANYA untuk font yang disebut; browser pun hanya mengunduh bobot yang benar-benar dipakai. */
export function fontFaceCss(names: string[]): string {
  return [...new Set(names)].flatMap((name) => {
    const def = known(name) ? FONTS[name] : null;
    if (!def?.file) return [];
    return def.faces!.map((face) => {
      const [weight, style = "normal"] = face.split("-");
      return `@font-face { font-family: "${name}"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url("/fonts/${def.file}-${face}.woff2") format("woff2"); }`;
    });
  }).join("\n");
}

/** Dipakai CSS dokumen yang tidak tahu nama fontnya: var(--doc-heading) / var(--doc-body). */
export const fontVars = (f: FontPair) => `:root { --doc-heading: ${fontStack(f.heading)}; --doc-body: ${fontStack(f.body)}; }`;

/** Font organisasi (Pengaturan → Tampilan). */
export function brandFonts(display: Record<string, unknown>): FontPair {
  return { heading: known(display.heading_font) ?? DEFAULT_FONT, body: known(display.font) ?? DEFAULT_FONT };
}

/** Font dokumen: pilihan khusus di Surat → Pengaturan, selebihnya mengikuti brand. */
export function documentFonts(general: Record<string, unknown>, display: Record<string, unknown>): FontPair {
  const brand = brandFonts(display);
  const c = (general.letter_config ?? {}) as Record<string, unknown>;
  if (c.doc_body_font !== undefined || c.doc_heading_font !== undefined) {
    return { heading: known(c.doc_heading_font) ?? brand.heading, body: known(c.doc_body_font) ?? brand.body };
  }
  // Pengaturan lama: "Times New Roman" selalu tersimpan sebagai bawaan form, jadi dianggap "ikuti brand"
  const old = known(c.body_font);
  return old && old !== "Times New Roman" ? { heading: old, body: old } : brand;
}

/** Pilihan khusus dokumen untuk form ("" = ikuti brand). */
export function documentFontChoice(raw: Record<string, unknown>): FontPair {
  if (raw.doc_body_font !== undefined || raw.doc_heading_font !== undefined) {
    return { heading: known(raw.doc_heading_font) ?? "", body: known(raw.doc_body_font) ?? "" };
  }
  const old = known(raw.body_font);
  return old && old !== "Times New Roman" ? { heading: old, body: old } : { heading: "", body: "" };
}

/** Font yang dibekukan pada dokumen bertanda tangan, bila sah. */
export function frozenFonts(value: unknown): FontPair | null {
  const v = (value ?? {}) as Record<string, unknown>;
  const heading = known(v.heading), body = known(v.body);
  return heading && body ? { heading, body } : null;
}
