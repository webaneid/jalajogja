// Isian panjang disimpan sebagai JSON Tiptap (atau teks biasa lama). Aman dipakai di client.
export const MAX_RICH = 60_000;

export const isRichDoc = (v: string) => v.startsWith('{"type":"doc"');

const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%]+\)|[a-z]{3,20})$/i;

/** Isian datang dari client: tautan dan warna dibatasi supaya tidak bisa menyelipkan class atau CSS ke layar pembaca. */
function cleanNode(node: unknown): void {
  if (!node || typeof node !== "object") return;
  const n = node as { attrs?: Record<string, unknown>; marks?: { type?: string; attrs?: Record<string, unknown> }[]; content?: unknown[] };
  if (n.attrs) delete n.attrs.class;
  if (Array.isArray(n.marks)) {
    n.marks = n.marks.filter((m) => m?.type !== "link" || (typeof m.attrs?.href === "string" && SAFE_HREF.test(m.attrs.href)));
    for (const m of n.marks) {
      if (m.type === "link") m.attrs = { href: m.attrs!.href };
      else if (m.attrs) {
        delete m.attrs.class;
        if (m.attrs.color && !SAFE_COLOR.test(String(m.attrs.color))) delete m.attrs.color;
      }
    }
  }
  if (Array.isArray(n.content)) n.content.forEach(cleanNode);
}

/** "" bila tidak ada isi apa pun, null bila terlalu panjang (JSON tidak boleh dipotong). */
export function cleanRich(raw: unknown): string | null {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v.length > MAX_RICH) return null;
  if (isRichDoc(v) && !/"type":"(text|image|table|fieldList|galleryBlock)"/.test(v)) return "";
  if (!isRichDoc(v)) return v;
  try {
    const doc = JSON.parse(v);
    cleanNode(doc);
    return JSON.stringify(doc);
  } catch {
    return v; // bukan JSON sah: ditampilkan sebagai teks biasa
  }
}
