// Urutan tampilan susunan pengurus publik — docs/rencana-pengurus-periode.md § 14.

/** Urutan Tampil: 0 = koordinator, selain itu 1. */
export const displayOrder = (value: number): 0 | 1 => (value === 0 ? 0 : 1);

/** Divisi menurut nomor urut; bila sama, menurut tingkat hirarki (induk dulu), lalu nama. */
export function orderDivisions<T extends { id: string; parentId: string | null; sortOrder: number; name: string }>(divisions: T[]): T[] {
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
  return [...divisions].sort((a, b) => a.sortOrder - b.sortOrder || depth(a) - depth(b) || a.name.localeCompare(b.name));
}
