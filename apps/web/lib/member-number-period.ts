// Periode terbit nomor induk ("YYYY-MM") — dasar grafik Kenaikan Anggota. Fungsi murni.
// Nomor IKPM: {tahun}{DDMMYYYY}{urutan}. Nomor forum: lihat lib/forum-membership-number.ts.
// Nomor hanya menyimpan bulan pada format Bulan-Tahun; selain itu bulan diambil dari tanggal masuk bila
// tahunnya sama, kalau tidak "00" (ikut hitungan tahunan dan total, tanpa bulan).
import type { ForumMembershipNumberFormat } from "@/lib/forum-membership-number";

export function numberPeriodKey(
  number: string,
  fallbackMonth: string,
  forumFormat: ForumMembershipNumberFormat | null = null,
): string {
  const monthYear = /^(0[1-9]|1[0-2])((?:19|20)\d{2})\.\d+$/.exec(number);
  if (monthYear) return `${monthYear[2]}-${monthYear[1]}`;

  const short = /^(\d{4})\.\d+$/.exec(number)?.[1];
  let year: string | undefined;
  if (short) year = forumFormat === "joinyear_gradyear_seq" ? `20${short.slice(0, 2)}` : short;
  else year = /^((?:19|20)\d{2})\d{13,}$/.exec(number)?.[1];

  if (!year || !/^(19|20)\d{2}$/.test(year)) return fallbackMonth; // nomor bentuk lain (mis. hasil impor)
  return fallbackMonth.startsWith(year) ? fallbackMonth : `${year}-00`;
}
