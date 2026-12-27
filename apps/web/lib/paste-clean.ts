// Tempelan dari Word/Google Docs/web: yang dipertahankan hanya struktur (paragraf, daftar, tabel) + tebal + miring.
// Semua gaya, lebar, warna, font, gambar, dan perataan dibuang. Berjalan di browser.
import { cleanWordHtml } from "@/lib/paste-word";

const BLOCK = new Set(["P", "UL", "OL", "LI", "TABLE", "TBODY", "THEAD", "TR", "TD", "TH"]);
const RENAME: Record<string, string> = { H1: "P", H2: "P", H3: "P", H4: "P", H5: "P", H6: "P", DIV: "P", BLOCKQUOTE: "P" };
const DROP = new Set(["STYLE", "SCRIPT", "META", "TITLE", "LINK", "IMG", "SVG", "O:P", "V:IMAGEDATA", "V:SHAPE", "COLGROUP", "COL", "IFRAME", "OBJECT"]);

/** Deretan spasi tak terputus (tab Word) dibuat bisa melipat tanpa hilang lebarnya. */
const softenSpaces = (t: string) =>
  t.replace(/ {2,}/g, (run) => "  ".repeat(run.length).slice(0, run.length)).replace(/^ $/, " ");

export function cleanPastedHtml(html: string): string {
  const source = new DOMParser().parseFromString(cleanWordHtml(html), "text/html");
  const out = document.implementation.createHTMLDocument();

  function copy(node: Node, into: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      into.appendChild(out.createTextNode(softenSpaces(node.textContent ?? "")));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (DROP.has(tag)) return;

    if (tag === "BR") { into.appendChild(out.createElement("br")); return; }

    // Tebal/miring bisa berupa tag maupun gaya; Google Docs membungkus semuanya dalam <b style="font-weight:normal">
    const weight = el.style?.fontWeight ?? "";
    const bold = weight ? weight === "bold" || Number(weight) >= 600 : tag === "B" || tag === "STRONG";
    const italic = el.style?.fontStyle ? el.style.fontStyle === "italic" : tag === "I" || tag === "EM";

    // Blok milik editor sendiri (salin-tempel di dalam dokumen) dipertahankan
    const own = ["data-fields", "data-field-row", "data-field-label", "data-field-value", "data-page-break"].find((a) => el.hasAttribute(a));
    if (own) {
      const block = out.createElement("div");
      block.setAttribute(own, "");
      if (el.hasAttribute("data-lampiran")) block.setAttribute("data-lampiran", "");
      if (el.hasAttribute("data-width")) block.setAttribute("data-width", el.getAttribute("data-width")!);
      into.appendChild(block);
      el.childNodes.forEach((child) => copy(child, block));
      return;
    }

    let target: Node = into;
    const name = RENAME[tag] ?? tag;
    // DIV pembungkus (bukan paragraf) cukup diteruskan isinya
    const wrapper = tag === "DIV" && Array.from(el.children).some((c) => BLOCK.has(c.tagName) || c.tagName === "DIV");
    if (BLOCK.has(name) && !wrapper) {
      const block = out.createElement(name.toLowerCase());
      for (const attr of ["colspan", "rowspan"]) if (el.hasAttribute(attr)) block.setAttribute(attr, el.getAttribute(attr)!);
      into.appendChild(block);
      target = block;
    }
    if (bold) target = target.appendChild(out.createElement("strong"));
    if (italic) target = target.appendChild(out.createElement("em"));
    el.childNodes.forEach((child) => copy(child, target));
  }

  source.body.childNodes.forEach((child) => copy(child, out.body));
  return out.body.innerHTML;
}
