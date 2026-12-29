// Lama masa kepengurusan (tahun) — dipakai form (client) dan server.
export const TERM_YEARS_KEY = "officer_term_years";
export const TERM_YEARS_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Angka 1–10 atau null bila tidak valid. */
export function parseTermYears(value: unknown): number | null {
  return typeof value === "number" && TERM_YEARS_OPTIONS.includes(value) ? value : null;
}

export const TERM_STATUS_LABEL = { draft: "Akan Datang", active: "Aktif", closed: "Arsip" } as const;

/** Tanggal selesai = mulai + N tahun − 1 hari (mis. 1 Jan 2027 + 2 th → 31 Des 2028). */
export function termEndDate(start: string, years: number): string {
  const d = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCFullYear(d.getUTCFullYear() + years);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Alamat laman publik per masa jabatan: "2024-2029" (tanpa tanggal selesai: "2024"). Tahun yang sama diberi "-2", dst,
 * urut dari yang paling lama. Hanya periode terbit yang dihitung.
 */
export function termPathSlugs<T extends { id: string; startDate: string; endDate: string | null; createdAt: Date }>(
  terms: T[],
): (T & { path: string })[] {
  const used = new Map<string, number>();
  const paths = new Map<string, string>();
  [...terms]
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.createdAt.getTime() - b.createdAt.getTime())
    .forEach((t) => {
      const base = t.startDate.slice(0, 4) + (t.endDate ? `-${t.endDate.slice(0, 4)}` : "");
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      paths.set(t.id, n === 1 ? base : `${base}-${n}`);
    });
  return terms.map((t) => ({ ...t, path: paths.get(t.id)! }));
}

/**
 * Postgres menerima satu UUID dalam banyak penulisan (huruf besar, tanpa tanda hubung, berkurung), sedangkan penjaga
 * membandingkan teks. Hanya bentuk baku yang diterima: null = kosong, undefined = tidak sah.
 */
export function canonicalUuid(id: unknown): string | null | undefined {
  if (id === null || id === undefined || id === "") return null;
  const value = typeof id === "string" ? id.trim().toLowerCase() : "";
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value) ? value : undefined;
}
