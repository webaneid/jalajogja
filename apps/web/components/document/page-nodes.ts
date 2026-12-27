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

/** Kepala harus simpul pertama dan kaki simpul terakhir, apa pun yang diketik atau dihapus. */
export const DocPartGuard = Extension.create({
  name: "docPartGuard",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, _old, state) => {
          if (!transactions.some((t) => t.docChanged)) return null;
          const { docPart, paragraph } = state.schema.nodes;
          const found: Record<string, number> = {};
          const extra: { pos: number; size: number }[] = [];
          state.doc.forEach((child, pos, index) => {
            if (child.type !== docPart) return;
            const slot = child.attrs.slot as string;
            const rightPlace = slot === "head" ? index === 0 : index === state.doc.childCount - 1;
            if (rightPlace && found[slot] === undefined) found[slot] = pos;
            else extra.push({ pos, size: child.nodeSize });
          });
          const tr = state.tr;
          for (const e of extra.reverse()) tr.delete(e.pos, e.pos + e.size);
          if (found.head === undefined) tr.insert(0, docPart!.create({ slot: "head" }));
          if (found.foot === undefined) tr.insert(tr.doc.content.size, docPart!.create({ slot: "foot" }));
          // Selalu ada paragraf tepat sebelum kaki, supaya bisa mengetik setelah tabel / di dokumen kosong
          const count = tr.doc.childCount;
          if (count < 3 || tr.doc.child(count - 2).type !== paragraph) {
            tr.insert(tr.doc.content.size - tr.doc.child(count - 1).nodeSize, paragraph!.create());
          }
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
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: () => ["div", { "data-page-break": "", class: "doc-break" }],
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
  return {
    ...doc,
    content: [
      { type: "docPart", attrs: { slot: "head", html: head } },
      ...body,
      ...(body.at(-1)?.type === "paragraph" ? [] : [{ type: "paragraph" }]),
      { type: "docPart", attrs: { slot: "foot", html: foot } },
    ],
  };
}
