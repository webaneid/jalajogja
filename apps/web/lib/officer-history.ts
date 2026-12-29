// Pengurus lama (nama saja) dan aturan "siapa ketuanya" — docs/rencana-pengurus-periode.md § 13.
export const FOUNDED_YEAR_KEY = "org_founded_year";

/** Ketua = jabatan diawali "Ketua Umum"; bila tidak ada, jabatan tepat "Ketua". */
export function leadersOf<T extends { position: string }>(people: T[]): T[] {
  const chiefs = people.filter((p) => /^ketua\s+umum\b/i.test(p.position.trim()));
  return chiefs.length ? chiefs : people.filter((p) => /^ketua$/i.test(p.position.trim()));
}
