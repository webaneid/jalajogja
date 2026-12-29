// Urutan tampilan susunan pengurus publik — docs/rencana-pengurus-periode.md § 14.

/** Urutan Tampil: 0 = koordinator, selain itu 1. */
export const displayOrder = (value: number): 0 | 1 => (value === 0 ? 0 : 1);

/**
 * Baris susunan: divisi bernomor urut sama berada di satu baris (mis. Ketua 1 dan Ketua 2).
 * Bila nomor urut tidak diisi sama sekali (semua 0), barisnya mengikuti tingkat hirarki induk divisi.
 */
export function divisionRows<T extends { id: string; parentId: string | null; sortOrder: number; name: string }>(divisions: T[]): T[][] {
  const byId = new Map(divisions.map((d) => [d.id, d]));
  const depth = (d: T) => {
    const seen = new Set([d.id]); // data melingkar tidak boleh membuat putaran tanpa akhir
    let parent = d.parentId ? byId.get(d.parentId) : undefined;
    while (parent && !seen.has(parent.id)) {
      seen.add(parent.id);
      parent = parent.parentId ? byId.get(parent.parentId) : undefined;
    }
    return seen.size;
  };
  const unnumbered = divisions.every((d) => d.sortOrder === 0);
  const level = (d: T) => (unnumbered ? depth(d) : d.sortOrder);
  const rows = new Map<number, T[]>();
  for (const d of [...divisions].sort((a, b) => level(a) - level(b) || a.name.localeCompare(b.name, "id", { numeric: true })))
    rows.set(level(d), [...(rows.get(level(d)) ?? []), d]);
  return [...rows.values()];
}
