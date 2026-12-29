// Lama masa kepengurusan (tahun) — dipakai form (client) dan server.
export const TERM_YEARS_KEY = "officer_term_years";
export const TERM_YEARS_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Angka 1–10 atau null bila tidak valid. */
export function parseTermYears(value: unknown): number | null {
  return typeof value === "number" && TERM_YEARS_OPTIONS.includes(value) ? value : null;
}
