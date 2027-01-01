// Logika penyusun menu (dashboard): daftar datar + kedalaman, seperti WordPress. Murni, tanpa React.
import { NAV_MAX_DEPTH, buildNavTree, type NavItem, type NavMenu, type NavNode } from "./nav-menu";

export type EditorItem = NavItem & { depth: number };

export function toEditorItems(menu: NavMenu): EditorItem[] {
  const walk = (nodes: NavNode[], depth: number): EditorItem[] =>
    nodes.flatMap(({ children, ...item }) => [{ ...item, depth }, ...walk(children, depth + 1)]);
  return walk(buildNavTree(menu), 0);
}

/** parentId diturunkan dari urutan + kedalaman. */
export function toNavMenu(items: EditorItem[]): NavMenu {
  const last: string[] = [];
  return items.map(({ depth, parentId: _old, ...item }, order) => {
    last[depth] = item.id;
    return { ...item, order, ...(depth > 0 ? { parentId: last[depth - 1] } : {}) };
  });
}

/** Indeks sesudah anak terakhir milik item ke-`i`. */
export function subtreeEnd(items: EditorItem[], i: number): number {
  let end = i + 1;
  while (end < items.length && items[end]!.depth > items[i]!.depth) end++;
  return end;
}

/** Berapa tingkat di bawah item ke-`i`. */
function height(items: EditorItem[], i: number): number {
  return Math.max(...items.slice(i, subtreeEnd(items, i)).map((x) => x.depth)) - items[i]!.depth;
}

const shift = (block: EditorItem[], by: number) => block.map((x) => ({ ...x, depth: x.depth + by }));

/**
 * Jatuhkan item `activeId` (beserta anaknya) di posisi `overId`, dengan kedalaman yang diminta dijepit ke
 * nilai yang sah. Mengembalikan daftar baru dan kedalaman akhirnya (dipakai juga untuk bayangan saat menyeret).
 */
export function moveItem(items: EditorItem[], activeId: string, overId: string, wantedDepth: number): { items: EditorItem[]; depth: number } {
  const from = items.findIndex((x) => x.id === activeId);
  if (from < 0) return { items, depth: 0 };
  const block = items.slice(from, subtreeEnd(items, from));
  if (block.slice(1).some((x) => x.id === overId)) return { items, depth: block[0]!.depth };

  const rest = [...items.slice(0, from), ...items.slice(from + block.length)];
  const overInItems = items.findIndex((x) => x.id === overId);
  let to = overId === activeId ? from : rest.findIndex((x) => x.id === overId);
  if (overId !== activeId && overInItems > from) to++; // menyeret ke bawah → sesudah item yang dilewati

  const prev = rest[to - 1];
  const next = rest[to];
  const max = prev ? Math.min(prev.depth + 1, NAV_MAX_DEPTH - height(items, from)) : 0;
  const min = Math.min(next ? next.depth : 0, max);
  const depth = Math.max(min, Math.min(max, wantedDepth));
  return { items: [...rest.slice(0, to), ...shift(block, depth - block[0]!.depth), ...rest.slice(to)], depth };
}

export function canIndent(items: EditorItem[], i: number): boolean {
  const prev = items[i - 1];
  return !!prev && items[i]!.depth <= prev.depth && items[i]!.depth + height(items, i) < NAV_MAX_DEPTH;
}

export function indent(items: EditorItem[], i: number): EditorItem[] {
  if (!canIndent(items, i)) return items;
  const end = subtreeEnd(items, i);
  return [...items.slice(0, i), ...shift(items.slice(i, end), 1), ...items.slice(end)];
}

/** Keluarkan satu tingkat: pindah ke bawah seluruh saudara, supaya saudaranya tidak ikut jadi anaknya. */
export function outdent(items: EditorItem[], i: number): EditorItem[] {
  const item = items[i];
  if (!item || item.depth === 0) return items;
  let parent = i - 1;
  while (items[parent]!.depth >= item.depth) parent--;
  const end = subtreeEnd(items, i);
  const parentEnd = subtreeEnd(items, parent);
  return [...items.slice(0, i), ...items.slice(end, parentEnd), ...shift(items.slice(i, end), -1), ...items.slice(parentEnd)];
}

/** Tukar dengan saudara sebelum (-1) atau sesudah (+1). */
export function moveSibling(items: EditorItem[], i: number, dir: -1 | 1): EditorItem[] {
  const item = items[i]!;
  const end = subtreeEnd(items, i);
  if (dir === 1) {
    if (items[end]?.depth !== item.depth) return items;
    const nextEnd = subtreeEnd(items, end);
    return [...items.slice(0, i), ...items.slice(end, nextEnd), ...items.slice(i, end), ...items.slice(nextEnd)];
  }
  let prev = i - 1;
  while (prev >= 0 && items[prev]!.depth > item.depth) prev--;
  if (prev < 0 || items[prev]!.depth !== item.depth) return items;
  return [...items.slice(0, prev), ...items.slice(i, end), ...items.slice(prev, i), ...items.slice(end)];
}

/** Hapus satu item; anaknya naik satu tingkat. */
export function removeItem(items: EditorItem[], i: number): EditorItem[] {
  const end = subtreeEnd(items, i);
  return [...items.slice(0, i), ...shift(items.slice(i + 1, end), -1), ...items.slice(end)];
}
