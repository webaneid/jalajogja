// Identitas produk untuk Google (merek, GTIN/ISBN, kondisi) — dipakai form, server, JSON-LD, dan umpan produk.
export const PRODUCT_CONDITIONS = ["new", "used", "refurbished"] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];
export const PRODUCT_CONDITION_LABELS: Record<ProductCondition, string> = { new: "Baru", used: "Bekas", refurbished: "Rekondisi" };
export const BRAND_MAX = 70;

export const cleanCondition = (v: unknown): ProductCondition =>
  PRODUCT_CONDITIONS.includes(v as ProductCondition) ? (v as ProductCondition) : "new";

export const cleanBrand = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, BRAND_MAX) : null;

/** GTIN/ISBN: 8, 12, 13, atau 14 digit dengan digit cek benar. Spasi dan strip diabaikan. */
export function parseGtin(v: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  const raw = typeof v === "string" ? v.replace(/[\s-]/g, "") : "";
  if (!raw) return { ok: true, value: null };
  const error = "Barcode/ISBN tidak valid: isi 8, 12, 13, atau 14 angka sesuai yang tertera di kemasan.";
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(raw)) return { ok: false, error };
  const digits = [...raw].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check ? { ok: true, value: raw } : { ok: false, error };
}
