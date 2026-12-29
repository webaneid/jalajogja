// Lama masa kepengurusan (tahun) — dipakai form (client) dan server.
export const TERM_YEARS_KEY = "officer_term_years";
export const TERM_YEARS_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Angka 1–10 atau null bila tidak valid. */
export function parseTermYears(value: unknown): number | null {
  return typeof value === "number" && TERM_YEARS_OPTIONS.includes(value) ? value : null;
}

export const TERM_STATUS_LABEL = { draft: "Draf", active: "Aktif", closed: "Selesai" } as const;

/** Tanggal selesai = mulai + N tahun − 1 hari (mis. 1 Jan 2027 + 2 th → 31 Des 2028). */
export function termEndDate(start: string, years: number): string {
  const d = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCFullYear(d.getUTCFullYear() + years);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
