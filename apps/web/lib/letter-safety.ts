// Nilai pengaturan surat masuk ke HTML yang dirender Chromium di server — semuanya dianggap
// tidak tepercaya, diperiksa saat disimpan DAN saat dirender (data lama). docs/audit-surat-2026-12.md S3

export const safeFont = (v: unknown, fallback = "Times New Roman") =>
  typeof v === "string" && /^[A-Za-z0-9 -]{1,60}$/.test(v) ? v : fallback;

export const safeMargin = (v: unknown, fallback: number) => {
  const n = Number(v);
  return v != null && Number.isFinite(n) ? Math.min(80, Math.max(0, n)) : fallback;
};

/** Hanya URL http(s) utuh; hasil `href` sudah meng-encode kutip, spasi, dan kurung sudut. */
export function safeImageUrl(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

export const safeHexColor = (v: unknown, fallback = "#000000") =>
  typeof v === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v) ? v : fallback;
