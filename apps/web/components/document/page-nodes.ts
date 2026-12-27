// Simpul khusus editor berhalaman.
import { Extension, Node } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

/**
 * Bagian dokumen yang tampil di kertas tetapi BUKAN isi (identitas di atas, tanda tangan di bawah).
 * HTML-nya WAJIB sudah di-escape oleh pembuatnya. Dibuang sebelum disimpan (`stripParts`).
 */
export const DocPart = Node.create({
  name: "docPart",
  group: "block",
  atom: true,
  selectable: false,
  draggable: false,
  addAttributes() {
    return { slot: { default: "head" }, html: { default: "" } };
  },
  renderHTML() {
    return ["div", { "data-doc-part": "" }];
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = `doc-part doc-part-${node.attrs.slot}`;
      dom.contentEditable = "false";
      dom.innerHTML = node.attrs.html as string;
      return {
        dom,
        ignoreMutation: () => true,
        update: (next) => {
          if (next.type.name !== "docPart") return false;
          if (dom.innerHTML !== next.attrs.html) dom.innerHTML = next.attrs.html as string;
          return true;
        },
      };
    };
  },
});

/** Kaki (tanda tangan) duduk sebelum halaman lampiran pertama; tanpa lampiran, di akhir dokumen. */
const isAttachment = (n: { type?: unknown; attrs?: unknown }, name?: string) =>
  (name ?? n.type) === "pageBreak" && !!(n.attrs as { lampiran?: boolean } | undefined)?.lampiran;

/** Kepala harus simpul pertama dan kaki di tempatnya, apa pun yang diketik atau dihapus. */
export const DocPartGuard = Extension.create({
  name: "docPartGuard",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, _old, state) => {
          if (!transactions.some((t) => t.docChanged)) return null;
          const { docPart, paragraph } = state.schema.nodes;
          const tr = state.tr;
          const scan = () => {
            const items: { slot: string; type: string; pos: number; size: number; index: number; attach: boolean }[] = [];
            tr.doc.forEach((c, pos, index) => items.push({
              slot: c.type === docPart ? (c.attrs.slot as string) : "", type: c.type.name, pos, size: c.nodeSize, index,
              attach: isAttachment(c, c.type.name),
            }));
            return items;
          };
          const items = scan();
          const attach = items.find((i) => i.attach);
          const footIndex = attach ? attach.index - 1 : items.length - 1;
          const wrong = items.filter((i, n) => i.slot && (i.slot === "head" ? i.index !== 0 : i.index !== footIndex)
            || (i.slot && items.findIndex((x) => x.slot === i.slot) !== n));
          // Simpul yang dipindah dipakai lagi, supaya isinya (HTML tanda tangan) tidak hilang
          const moved = Object.fromEntries(wrong.map((w) => [w.slot, tr.doc.nodeAt(w.pos)!]));
          for (const w of wrong.reverse()) tr.delete(w.pos, w.pos + w.size);
          if (!scan().some((i) => i.slot === "head")) tr.insert(0, moved.head ?? docPart!.create({ slot: "head" }));
          if (!scan().some((i) => i.slot === "foot")) {
            tr.insert(scan().find((i) => i.attach)?.pos ?? tr.doc.content.size, moved.foot ?? docPart!.create({ slot: "foot" }));
          }
          // Selalu ada paragraf tepat sebelum kaki, supaya bisa mengetik setelah tabel / di dokumen kosong
          const now = scan();
          const foot = now.find((i) => i.slot === "foot")!;
          if (foot.index < 2 || now[foot.index - 1]!.type !== "paragraph") tr.insert(foot.pos, paragraph!.create());
          return tr.docChanged ? tr.setMeta("addToHistory", false) : null;
        },
      }),
    ];
  },
});

/** Ganti halaman manual. Di layar: pengisi setinggi sisa halaman; di PDF: `break-after: page`. */
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      lampiran: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute("data-lampiran"),
        renderHTML: (a: { lampiran?: boolean }) => (a.lampiran ? { "data-lampiran": "" } : {}),
      },
    };
  },
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", { ...HTMLAttributes, "data-page-break": "", class: "doc-break" }],
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view: (view) => {
          let frame = 0;
          const fit = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              const breaks = view.dom.querySelectorAll<HTMLElement>(".doc-break");
              if (!breaks.length) return;
              const pages = [...view.dom.querySelectorAll(".breaker")];
              breaks.forEach((el) => {
                const top = el.getBoundingClientRect().top;
                // Akhir .breaker = awal area tulis halaman berikutnya
                const next = pages.map((p) => p.getBoundingClientRect().bottom).find((b) => b > top + 1);
                const height = next ? next - top : 24;
                if (Math.abs(el.getBoundingClientRect().height - height) > 1) el.style.height = `${height}px`;
              });
            });
          };
          // Paginasi menata ulang sesudah transaksi → ukur lagi saat DOM berubah
          const observer = new MutationObserver(fit);
          observer.observe(view.dom, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
          fit();
          return { update: fit, destroy: () => { observer.disconnect(); cancelAnimationFrame(frame); } };
        },
      }),
    ];
  },
});

type Json = { type?: string; content?: Json[]; [k: string]: unknown };

/**
 * Isi dari database tidak tepercaya: `docPart` dan `embedBlock` memasang HTML mentah di layar, jadi dibuang
 * di KEDALAMAN berapa pun. Hanya `withParts` yang boleh membuat `docPart`.
 */
export function withoutRawHtml(node: Json): Json {
  if (!node.content) return node;
  return {
    ...node,
    content: node.content.flatMap((n) => {
      if (n.type === "docPart") return [];
      if (n.type === "embedBlock") {
        const url = String((n.attrs as { url?: unknown } | undefined)?.url ?? "");
        return [{ type: "paragraph", ...(url && { content: [{ type: "text", text: url }] }) }];
      }
      return [withoutRawHtml(n)];
    }),
  };
}

export const stripParts = (doc: Json): Json => withoutRawHtml(doc);

export function withParts(doc: Json, head: string, foot: string): Json {
  const body = withoutRawHtml(doc).content ?? [];
  const at = body.findIndex((n) => isAttachment(n));
  const main = at < 0 ? body : body.slice(0, at);
  return {
    ...doc,
    content: [
      { type: "docPart", attrs: { slot: "head", html: head } },
      ...main,
      ...(main.at(-1)?.type === "paragraph" ? [] : [{ type: "paragraph" }]),
      { type: "docPart", attrs: { slot: "foot", html: foot } },
      ...(at < 0 ? [] : body.slice(at)),
    ],
  };
}
