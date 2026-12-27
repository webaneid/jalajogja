// Blok "Rincian": baris label : isian yang diketik langsung di kertas.
import { Node, mergeAttributes, type CommandProps } from "@tiptap/core";
import { Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { Selection, type EditorState } from "@tiptap/pm/state";
import { DEFAULT_FIELD_WIDTH, FIELD_STYLE, fieldWidth } from "@/lib/document-fields";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fields: {
      insertFields: () => ReturnType;
      setFieldWidth: (width: number) => ReturnType;
    };
  }
}

/** Posisi kursor di dalam blok Rincian, atau null. */
function locate(state: EditorState) {
  const { $from, empty } = state.selection;
  for (let d = $from.depth; d > 1; d--) {
    const cell = $from.node(d);
    const name = cell.type.name;
    if (name !== "fieldLabel" && name !== "fieldValue") continue;
    const row = $from.node(d - 1);
    const list = $from.node(d - 2);
    const rowPos = $from.before(d - 1);
    return {
      isLabel: name === "fieldLabel", empty, offset: $from.parentOffset, size: cell.content.size,
      row, list, rowPos, rowEnd: rowPos + row.nodeSize, index: $from.index(d - 2),
      listPos: $from.before(d - 2),
      labelEnd: rowPos + 2 + row.child(0).content.size,
      valueStart: rowPos + 1 + row.child(0).nodeSize + 1,
      valueEnd: rowPos + row.nodeSize - 2,
    };
  }
  return null;
}

const emptyRow = (state: EditorState) => {
  const { fieldRow, fieldLabel, fieldValue } = state.schema.nodes;
  return fieldRow!.create(null, [fieldLabel!.create(), fieldValue!.create()]);
};

/** Paragraf (boleh berisi ganti baris) → baris label:isian, tebal/miring ikut terbawa. */
function toRows(state: EditorState, paragraphs: PMNode[]) {
  const { fieldRow, fieldLabel, fieldValue } = state.schema.nodes;
  const rows: PMNode[] = [];
  let labelled = false;
  for (const paragraph of paragraphs) {
    const lines: PMNode[][] = [[]];
    paragraph.content.forEach((child) => {
      if (child.type.name === "hardBreak") lines.push([]);
      else lines.at(-1)!.push(child);
    });
    for (const nodes of lines) {
      const line = Fragment.from(nodes);
      const text = line.textBetween(0, line.size, undefined, "￼");
      if (!text.trim()) continue;
      const colon = text.indexOf(":");
      // Titik dua jauh di tengah kalimat bukan pemisah label
      const split = colon >= 0 && colon <= 30;
      // Kalimat pengantar "…pada:" bukan baris rincian: tanpa isian hanya dihitung bila labelnya pendek
      labelled ||= split && (text.slice(colon + 1).trim() !== "" || colon <= 15);
      const cut = (from: number, to: number) => {
        while (from < to && /\s/.test(text[from]!)) from++;
        while (to > from && /\s/.test(text[to - 1]!)) to--;
        return line.cut(from, to);
      };
      rows.push(fieldRow!.create(null, [
        fieldLabel!.create(null, split ? cut(0, colon) : Fragment.empty),
        fieldValue!.create(null, split ? cut(colon + 1, text.length) : cut(0, text.length)),
      ]));
    }
  }
  return labelled ? rows : null;
}

function insertFields({ state, tr, dispatch }: CommandProps) {
  if (locate(state)) return false;
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to);
  const fieldList = state.schema.nodes.fieldList!;
  if (!range) return false;
  const blocks: PMNode[] = [];
  for (let i = range.startIndex; i < range.endIndex; i++) blocks.push(range.parent.child(i));
  if (!blocks.every((b) => b.type.name === "paragraph")) return false;

  // Blok pilihan sering kebablasan ke kalimat pengantar/penutup: yang diubah hanya dari baris berlabel pertama sampai terakhir
  const labelled = blocks.map((b) => toRows(state, [b]) !== null);
  const first = labelled.indexOf(true);
  const last = labelled.lastIndexOf(true);
  const chosen = first < 0 ? blocks : blocks.slice(first, last + 1);
  const size = (list: PMNode[]) => list.reduce((n, b) => n + b.nodeSize, 0);
  const startPos = range.start + (first < 0 ? 0 : size(blocks.slice(0, first)));
  const startAt = range.startIndex + Math.max(first, 0);
  const endAt = startAt + chosen.length;

  const converted = toRows(state, chosen);
  const blank = blocks.length === 1 && blocks[0]!.content.size === 0;
  const replace = !!converted || blank;
  const list = fieldList.create(null, converted ?? [emptyRow(state)]);
  const from = replace ? startPos : range.end;
  const to = replace ? startPos + size(chosen) : range.end;
  if (!range.parent.canReplaceWith(replace ? startAt : range.endIndex, replace ? endAt : range.endIndex, fieldList)) return false;
  if (dispatch) {
    tr.replaceWith(from, to, list);
    // Kursor: ujung baris terakhir hasil ubahan, atau label baris kosong
    tr.setSelection(Selection.near(tr.doc.resolve(converted ? from + list.nodeSize - 3 : from + 3), converted ? -1 : 1));
  }
  return true;
}

export const FieldList = Node.create({
  name: "fieldList",
  group: "block",
  content: "fieldRow+",
  defining: true,
  priority: 1000, // Enter/Tab/Backspace di sini didahulukan dari perilaku bawaan
  addAttributes() {
    return {
      width: {
        default: DEFAULT_FIELD_WIDTH,
        parseHTML: (el) => fieldWidth(el.getAttribute("data-width")),
        renderHTML: () => ({}),
      },
    };
  },
  parseHTML: () => [{ tag: "div[data-fields]" }],
  renderHTML({ node, HTMLAttributes }) {
    const width = fieldWidth(node.attrs.width);
    return ["div", mergeAttributes(HTMLAttributes, {
      "data-fields": "", "data-width": width, class: "doc-fields", style: `${FIELD_STYLE.list};--doc-label:${width}mm`,
    }), 0];
  },
  addCommands() {
    return {
      insertFields: () => insertFields,
      setFieldWidth: (width) => ({ state, tr, dispatch }) => {
        const at = locate(state);
        if (!at) return false;
        if (dispatch) tr.setNodeMarkup(at.listPos, undefined, { width: fieldWidth(width) });
        return true;
      },
    };
  },
  addKeyboardShortcuts() {
    const go = (pos: number, dir: 1 | -1 = 1) =>
      this.editor.commands.command(({ tr }) => {
        tr.setSelection(Selection.near(tr.doc.resolve(pos), dir)).scrollIntoView();
        return true;
      });
    const addRow = (pos: number) =>
      this.editor.commands.command(({ state, tr }) => {
        tr.insert(pos, emptyRow(state)).setSelection(Selection.near(tr.doc.resolve(pos + 2))).scrollIntoView();
        return true;
      });
    /** Hapus baris kosong; baris terakhir yang tersisa diganti paragraf biasa. */
    const dropRow = (after: boolean) =>
      this.editor.commands.command(({ state, tr }) => {
        const at = locate(state)!;
        const paragraph = state.schema.nodes.paragraph!.create();
        if (at.list.childCount === 1) {
          tr.replaceWith(at.listPos, at.listPos + at.list.nodeSize, paragraph);
          tr.setSelection(Selection.near(tr.doc.resolve(at.listPos + 1)));
          return true;
        }
        tr.delete(at.rowPos, at.rowEnd);
        if (after) {
          const end = at.listPos + at.list.nodeSize - at.row.nodeSize;
          tr.insert(end, paragraph).setSelection(Selection.near(tr.doc.resolve(end + 1)));
        } else {
          tr.setSelection(Selection.near(tr.doc.resolve(at.rowPos), at.index === 0 ? 1 : -1));
        }
        return true;
      });
    const rowIsEmpty = (at: NonNullable<ReturnType<typeof locate>>) => at.row.textContent === "" && at.row.child(1).content.size === 0;

    return {
      Enter: () => {
        const at = locate(this.editor.state);
        if (!at) return false;
        // Enter di baris terakhir yang kosong = keluar dari blok
        if (rowIsEmpty(at) && at.index === at.list.childCount - 1) return dropRow(true);
        if (at.isLabel) return go(at.valueStart);
        return addRow(at.rowEnd);
      },
      Tab: () => {
        const at = locate(this.editor.state);
        if (!at) return false;
        if (at.isLabel) return go(at.valueEnd, -1);
        return at.index === at.list.childCount - 1 ? addRow(at.rowEnd) : go(at.rowEnd + 2);
      },
      "Shift-Tab": () => {
        const at = locate(this.editor.state);
        if (!at) return false;
        if (!at.isLabel) return go(at.labelEnd, -1);
        return at.index === 0 ? true : go(at.rowPos - 2, -1);
      },
      Backspace: () => {
        const at = locate(this.editor.state);
        if (!at || !at.empty || at.offset > 0) return false;
        if (!at.isLabel) return go(at.labelEnd, -1);
        if (rowIsEmpty(at)) return dropRow(false);
        return at.index === 0 ? true : go(at.rowPos - 2, -1);
      },
      Delete: () => {
        const at = locate(this.editor.state);
        return !!at && at.empty && at.offset === at.size; // jangan menggabung sel
      },
    };
  },
});

export const FieldRow = Node.create({
  name: "fieldRow",
  content: "fieldLabel fieldValue",
  defining: true,
  parseHTML: () => [{ tag: "div[data-field-row]" }],
  renderHTML: () => ["div", { "data-field-row": "", class: "doc-field", style: FIELD_STYLE.row }, 0],
});

export const FieldLabel = Node.create({
  name: "fieldLabel",
  content: "inline*",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-field-label]" }],
  renderHTML: () => ["div", { "data-field-label": "", class: "doc-field-label" }, 0],
});

export const FieldValue = Node.create({
  name: "fieldValue",
  content: "inline*",
  isolating: true,
  parseHTML: () => [{ tag: "div[data-field-value]" }],
  renderHTML: () => ["div", { "data-field-value": "", class: "doc-field-value" }, 0],
});
