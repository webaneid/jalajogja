// Deret grafik bulanan (12 bulan terakhir) dan tahunan dari jumlah per bulan "YYYY-MM".
// Fungsi murni — kueri wajib mengelompokkan dengan zona Asia/Jakarta agar cocok dengan currentMonthKey().

export type MonthRow = { month: string; a: number; b: number };
export type TrendPoint = { label: string; a: number; b: number };
export type TrendSet = { monthly: TrendPoint[]; yearly: TrendPoint[] };

const MIN_YEARS = 5;
const MAX_YEARS = 20;
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function currentMonthKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).format(now).slice(0, 7);
}

function periods(rows: MonthRow[], nowKey: string) {
  const year = Number(nowKey.slice(0, 4));
  const month = Number(nowKey.slice(5, 7));
  const months = Array.from({ length: 12 }, (_, i) => {
    const index = year * 12 + (month - 1) - (11 - i);
    const y = Math.floor(index / 12);
    const m = (index % 12) + 1;
    return { key: `${y}-${String(m).padStart(2, "0")}`, label: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}` };
  });
  const firstYear = rows.reduce((min, r) => Math.min(min, Number(r.month.slice(0, 4))), year);
  const span = Math.min(MAX_YEARS, Math.max(MIN_YEARS, year - firstYear + 1));
  const years = Array.from({ length: span }, (_, i) => String(year - span + 1 + i)).map((y) => ({ key: y, label: y }));
  return { months, years };
}

const sumIf = (rows: MonthRow[], field: "a" | "b", match: (month: string) => boolean) =>
  rows.reduce((total, r) => (match(r.month) ? total + r[field] : total), 0);

/** Dua nilai dijumlahkan per periode (mis. pemasukan dan pengeluaran). */
export function sumSeries(rows: MonthRow[], nowKey = currentMonthKey()): TrendSet {
  const { months, years } = periods(rows, nowKey);
  const build = (list: { key: string; label: string }[]) => list.map(({ key, label }) => ({
    label,
    a: sumIf(rows, "a", (m) => m.startsWith(key)),
    b: sumIf(rows, "b", (m) => m.startsWith(key)),
  }));
  return { monthly: build(months), yearly: build(years) };
}

/** Pertumbuhan: a = total kumulatif sampai akhir periode, b = tambahan pada periode itu. Masukan memakai `a`. */
export function growthSeries(rows: MonthRow[], nowKey = currentMonthKey()): TrendSet {
  const { months, years } = periods(rows, nowKey);
  const build = (list: { key: string; label: string }[]) => list.map(({ key, label }) => ({
    label,
    a: sumIf(rows, "a", (m) => m.slice(0, key.length) <= key),
    b: sumIf(rows, "a", (m) => m.startsWith(key)),
  }));
  return { monthly: build(months), yearly: build(years) };
}
