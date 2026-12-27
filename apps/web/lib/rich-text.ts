// Isian panjang disimpan sebagai JSON Tiptap (atau teks biasa lama). Aman dipakai di client.
export const MAX_RICH = 60_000;

export const isRichDoc = (v: string) => v.startsWith('{"type":"doc"');

/** "" bila tidak ada isi apa pun, null bila terlalu panjang (JSON tidak boleh dipotong). */
export function cleanRich(raw: unknown): string | null {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v.length > MAX_RICH) return null;
  if (isRichDoc(v) && !/"type":"(text|image|table|fieldList|galleryBlock)"/.test(v)) return "";
  return v;
}
