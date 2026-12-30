// Rincian kategori dan rekap bulanan keuangan (lampiran laporan). Isian manual; fungsi murni.
import type { ReportFinance, ReportFinanceRow } from "@jalajogja/db";
import { FINANCE_ROWS } from "@/lib/report-fields";

export const MAX_FINANCE_ROWS = 40;
const MAX_MONTHS = 24;

const amount = (v: unknown) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 99_999_999_999_999) : 0;
};
const record = (v: unknown) => (v && typeof v === "object" ? v as Record<string, unknown> : {});

export function cleanFinance(raw: unknown): ReportFinance {
  const input = record(raw);
  const rows = (v: unknown, side: "in" | "out"): ReportFinanceRow[] => (Array.isArray(v) ? v : []).slice(0, MAX_FINANCE_ROWS).flatMap((r) => {
    const label = typeof record(r).label === "string" ? (record(r).label as string).trim().slice(0, 150) : "";
    const value = amount(record(r).amount);
    const category = categoriesOf(side).find((c) => c.key === record(r).category)?.key;
    return label || value ? [{ label, amount: value, ...(category ? { category } : {}) }] : [];
  });
  const months = Object.fromEntries(Object.entries(record(input.months))
    .filter(([k]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k)).slice(0, MAX_MONTHS)
    .map(([k, v]) => [k, { in: amount(record(v).in), out: amount(record(v).out) }] as const)
    .filter(([, v]) => v.in || v.out));
  return { income: rows(input.income, "in"), expense: rows(input.expense, "out"), months };
}

/** Baris pedoman yang bisa dipilih di rincian pemasukan ("in") atau pengeluaran ("out"). */
export const categoriesOf = (side: "in" | "out") => FINANCE_ROWS.filter((r) => r.side === side);

/**
 * Angka 7 baris pedoman. Sisi yang punya rincian berkategori dihitung dari rincian (`auto`);
 * selain itu memakai isian manual. Isian manual tidak dihapus.
 */
export function financeAmounts(saved: Record<string, string>, detail: ReportFinance) {
  const used = (rows: ReportFinanceRow[]) => rows.some((r) => r.category);
  const auto = { in: used(detail.income), out: used(detail.expense) };
  const amounts: Record<string, number> = Object.fromEntries(FINANCE_ROWS.map((r) => [r.key, auto[r.side]
    ? totalOf((r.side === "in" ? detail.income : detail.expense).filter((row) => row.category === r.key))
    : Number(saved[r.key] ?? 0) || 0]));
  return { amounts, auto };
}

/** Bulan-bulan dalam masa laporan ("YYYY-MM"). */
export function periodMonths(start: string, end: string): string[] {
  const out: string[] = [];
  let [y, m] = start.split("-").map(Number) as [number, number];
  while (out.length < MAX_MONTHS) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > end.slice(0, 7)) break;
    out.push(key);
    [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1];
  }
  return out;
}

export const monthLabel = (key: string) =>
  new Date(`${key}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

/** Rekap bulanan dengan surplus dan saldo berjalan. */
export function monthlyRecap(keys: string[], months: ReportFinance["months"], opening: number) {
  let balance = opening;
  return keys.map((key) => {
    const { in: masuk, out: keluar } = months[key] ?? { in: 0, out: 0 };
    balance += masuk - keluar;
    return { key, in: masuk, out: keluar, surplus: masuk - keluar, balance };
  });
}

export const totalOf = (rows: ReportFinanceRow[]) => rows.reduce((n, r) => n + r.amount, 0);
