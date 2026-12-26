"use client";

// Editor dokumen berhalaman (kertas nyata). docs/rencana-editor-dokumen.md
import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { PaginationPlus } from "tiptap-pagination-plus";
import { TableKitPlus } from "tiptap-table-plus";
import { documentBodyCss, mmToPx, PAPERS, type Margins, type Paper } from "@/lib/document-style";
import { cleanWordHtml } from "@/lib/paste-word";

export type DocumentEditorProps = {
  content?: object | null;
  onChange?: (json: object) => void;
  paper: Paper;
  margins: Margins;
  font?: string;
  headerHtml?: string;   // kop: hanya halaman 1
};

export function DocumentEditor({ content, onChange, paper, margins, font = "Times New Roman", headerHtml = "" }: DocumentEditorProps) {
  const page = {
    pageWidth: mmToPx(PAPERS[paper].w), pageHeight: mmToPx(PAPERS[paper].h),
    marginTop: mmToPx(margins.top), marginBottom: mmToPx(margins.bottom),
    marginLeft: mmToPx(margins.left), marginRight: mmToPx(margins.right),
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TableKitPlus,
      PaginationPlus.configure({
        ...page, pageGap: 24, pageGapBorderSize: 1, pageGapBorderColor: "#d4d4d8", pageBreakBackground: "#f4f4f5",
        contentMarginTop: 0, contentMarginBottom: 0, headerLeft: "", headerRight: "", footerLeft: "", footerRight: "",
        customHeader: headerHtml ? { 1: { headerLeft: headerHtml, headerRight: "" } } : {},
      }),
    ],
    content: content ?? "<p></p>",
    onUpdate: ({ editor }) => onChange?.(editor.getJSON()),
    editorProps: { attributes: { class: "doc-body focus:outline-none", spellcheck: "false" }, transformPastedHTML: cleanWordHtml },
  });

  useEffect(() => {
    if (!editor) return;
    editor.commands.updatePageWidth(page.pageWidth);
    editor.commands.updatePageHeight(page.pageHeight);
    editor.commands.updateMargins({ top: page.marginTop, bottom: page.marginBottom, left: page.marginLeft, right: page.marginRight });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, page.pageWidth, page.pageHeight, page.marginTop, page.marginBottom, page.marginLeft, page.marginRight]);

  return (
    <div className="overflow-auto rounded-lg border border-border bg-zinc-100 p-4">
      <style>{documentBodyCss(".doc-body", font)}</style>
      <EditorContent editor={editor} className="mx-auto w-fit bg-white shadow" />
    </div>
  );
}
