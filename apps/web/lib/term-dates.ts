// Status periode kepengurusan dihitung dari tanggal (ADR-0015). Fungsi murni, aman dipakai di client.
export type TermStatus = "draft" | "active" | "closed";
type Range = { startDate: string; endDate: string | null };

export const todayWib = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
export const covers = (t: Range, day: string) => t.startDate <= day && (!t.endDate || t.endDate >= day);
export const overlaps = (a: Range, b: Range) =>
  (!b.endDate || a.startDate <= b.endDate) && (!a.endDate || b.startDate <= a.endDate);

/** Yang memuat hari ini = aktif (data lama bertumpuk: mulai paling akhir), sudah mulai = arsip, sisanya akan datang. */
export function termStatuses<T extends Range & { id: string }>(terms: T[], day: string): Map<string, TermStatus> {
  const current = terms.filter((t) => covers(t, day)).sort((a, b) => b.startDate.localeCompare(a.startDate) || b.id.localeCompare(a.id))[0];
  return new Map(terms.map((t) => [t.id, t.id === current?.id ? "active" : t.startDate <= day ? "closed" : "draft"]));
}
