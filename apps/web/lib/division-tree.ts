// Hierarki divisi lewat "induk divisi" (ADR-0014). Aman dipakai di client; tahan data melingkar.
type Node = { id: string; parentId: string | null };

/** Semua divisi di bawah `ids`, sedalam apa pun; `ids` sendiri tidak ikut. */
export function descendantsOf(nodes: Node[], ids: string[]): string[] {
  const seen = new Set(ids);
  const found: string[] = [];
  let next = ids;
  while (next.length) {
    next = nodes.filter((n) => n.parentId && next.includes(n.parentId) && !seen.has(n.id)).map((n) => n.id);
    for (const id of next) { seen.add(id); found.push(id); }
  }
  return found;
}

/** Urutan berjenjang: anak tepat di bawah induknya, urutan antar saudara mengikuti urutan masukan. */
export function treeOrder<T extends Node>(nodes: T[]): (T & { depth: number })[] {
  const ids = new Set(nodes.map((n) => n.id));
  const done = new Set<string>();
  const out: (T & { depth: number })[] = [];
  const walk = (n: T, depth: number) => {
    if (done.has(n.id)) return;
    done.add(n.id);
    out.push({ ...n, depth });
    for (const child of nodes) if (child.parentId === n.id) walk(child, depth + 1);
  };
  for (const n of nodes) if (!n.parentId || !ids.has(n.parentId)) walk(n, 0);
  for (const n of nodes) walk(n, 0); // sisa: data melingkar, tetap ditampilkan
  return out;
}
