// Aturan nominal donasi — aman dipakai di browser dan server. docs/audit-donasi-2026-12.md §8.
export const DONATION_MIN = 10_000;
export const DONATION_MAX = 100_000_000_000;

export const donationMinMessage = `Donasi minimal Rp ${DONATION_MIN.toLocaleString("id-ID")}.`;

/** null = sah. Nominal rupiah bulat, dalam batas. */
export function donationAmountError(amount: number): string | null {
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) return "Nominal donasi tidak valid.";
  if (amount < DONATION_MIN) return donationMinMessage;
  if (amount > DONATION_MAX) return "Nominal donasi terlalu besar.";
  return null;
}

/** null = sedang menerima donasi (status sudah diperiksa terpisah). */
export function campaignPeriodError(c: { startsAt: Date | null; endsAt: Date | null }, now = new Date()): string | null {
  if (c.startsAt && now < c.startsAt) return "Campaign ini belum dibuka.";
  if (c.endsAt && now > c.endsAt) return "Campaign ini sudah berakhir.";
  return null;
}

/** Pilihan nominal yang ditawarkan form: "Nominal Tetap" campaign mengalahkan daftar rekomendasi. */
export function donationChoices(recommended: number[], defaultAmount: string | number | null | undefined) {
  const fixed = defaultAmount != null && Number(defaultAmount) > 0 ? Number(defaultAmount) : null;
  return { fixed, amounts: fixed != null ? [fixed] : recommended.filter((n) => !donationAmountError(n)) };
}
