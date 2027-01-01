"use client";

// Editor isian laporan: toolbar dan gaya isi sama dengan editor Surat, tanpa tampilan kertas.
// Lebar ketik = lebar kertas dikurangi margin Surat, supaya pemenggalan baris mirip PDF.
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import { DocumentToolbar } from "@/components/document/document-toolbar";
import { FieldLabel, FieldList, FieldRow, FieldValue } from "@/components/document/field-nodes";
import { documentBodyCss, EDITOR_ONLY_CSS, PAPERS } from "@/lib/document-style";
import { cleanPastedHtml } from "@/lib/paste-clean";
import { isRichDoc } from "@/lib/rich-text";
import type { PageSettings } from "@/lib/page-settings";

/** Teks biasa (nilai otomatis atau isian lama) → dokumen Tiptap. */
function parse(content: string) {
  if (isRichDoc(content)) {
    try { return JSON.parse(content); } catch { /* jatuh ke teks biasa */ }
  }
  return {
    type: "doc",
    content: content.split(/\n+/).map((t) => ({ type: "paragraph", ...(t ? { content: [{ type: "text", text: t }] } : {}) })),
  };
}

/** Nilai awal hanya dibaca sekali; untuk mengganti isi dari luar, ubah `key`. */
export function RichField({ value, onChange, page, editable = true, label, plain = false }: {
  value: string; onChange: (v: string) => void; page: PageSettings; editable?: boolean; label: string;
  /** Tampilan baca: tanpa kotak isian */
  plain?: boolean;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({ link: { autolink: false, openOnClick: false } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle, Color, Highlight.configure({ multicolor: true }),
      Table, TableRow, TableHeader, TableCell,
      FieldList, FieldRow, FieldLabel, FieldValue,
    ],
    content: parse(value),
    onUpdate: ({ editor }) => onChange(JSON.stringify(editor.getJSON())),
    editorProps: {
      attributes: { class: "doc-body min-h-16 focus:outline-none", "aria-label": label },
      transformPastedHTML: cleanPastedHtml,
    },
  });
  const width = PAPERS[page.paper].w - page.margins.left - page.margins.right;

  return (
    <div className={plain ? "" : "group rounded-md border border-border bg-white text-black focus-within:ring-1 focus-within:ring-ring"}>
      <style>{documentBodyCss(".doc-body", page.fonts) + EDITOR_ONLY_CSS}</style>
      {/* Menutup belakangan: kalau langsung hilang, isi di bawahnya melompat dan klik pertama meleset */}
      {editable && editor && (
        <div className="invisible max-h-0 overflow-hidden transition-[max-height,visibility] delay-500 duration-0 group-focus-within:visible group-focus-within:max-h-96 group-focus-within:overflow-visible group-focus-within:delay-0">
          <DocumentToolbar editor={editor} compact />
        </div>
      )}
      <div className={plain ? "overflow-x-auto [&_.doc-body]:min-h-0" : "overflow-x-auto p-3"}>
        <EditorContent editor={editor} style={{ width: `${width}mm`, maxWidth: "100%" }} />
      </div>
    </div>
  );
}
