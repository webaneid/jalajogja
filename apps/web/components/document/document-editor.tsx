"use client";

// Editor dokumen berhalaman (kertas nyata). docs/rencana-editor-dokumen.md
import { useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { PaginationPlus } from "tiptap-pagination-plus";
import { TableKitPlus } from "tiptap-table-plus";
import { documentBodyCss, mmToPx, PAPERS, type Margins, type Paper } from "@/lib/document-style";
import { cleanPastedHtml } from "@/lib/paste-clean";

export type PageImage = { src: string; gap: number }; // gap = jarak ke isi (mm)

export type DocumentEditorProps = {
  content?: object | null;
  onChange?: (json: object) => void;
  paper: Paper;
  margins: Margins;
  font?: string;
  header?: PageImage | null;  // kop: halaman 1, menempel tepi atas selebar kertas
  footer?: PageImage | null;  // tiap halaman, menempel tepi bawah selebar kertas
};

/** Tinggi gambar harus diketahui SEBELUM paginasi mengukur — dihitung dari rasio aslinya. */
function useImageHeight(src: string | undefined, width: number) {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    setHeight(null);
    if (!src) return;
    const img = new Image();
    img.onload = () => setHeight(img.naturalWidth ? (width * img.naturalHeight) / img.naturalWidth : 0);
    img.onerror = () => setHeight(0);
    img.src = src;
  }, [src, width]);
  return src ? height : 0;
}

const imageHtml = (src: string, width: number, height: number) =>
  `<img src="${src.replace(/"/g, "%22")}" alt="" style="display:block;width:${width}px;height:${height}px;max-width:none">`;

export function DocumentEditor(props: DocumentEditorProps) {
  const width = mmToPx(PAPERS[props.paper].w);
  const headerHeight = useImageHeight(props.header?.src, width);
  const footerHeight = useImageHeight(props.footer?.src, width);
  if (headerHeight === null || footerHeight === null) return <p className="p-6 text-sm text-muted-foreground">Memuat kop…</p>;
  // Paket paginasi tidak menerima pergantian kop/footer yang andal → pasang ulang bila berubah
  const key = JSON.stringify([props.paper, props.margins, props.header?.src.slice(-40), props.header?.gap, props.footer?.src.slice(-40), props.footer?.gap]);
  return <Pages key={key} {...props} headerHeight={headerHeight} footerHeight={footerHeight} />;
}

let draft: object | null = null; // isi dipertahankan saat halaman dipasang ulang

function Pages({ content, onChange, paper, margins, font = "Times New Roman", header, footer, headerHeight, footerHeight }:
  DocumentEditorProps & { headerHeight: number; footerHeight: number }) {
  const width = mmToPx(PAPERS[paper].w);
  const left = mmToPx(margins.left);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TableKitPlus,
      PaginationPlus.configure({
        pageWidth: width, pageHeight: mmToPx(PAPERS[paper].h),
        marginTop: mmToPx(margins.top), marginLeft: left, marginRight: mmToPx(margins.right),
        // Footer gambar menempel tepi: tanpa margin bawah, jaraknya lewat contentMarginBottom
        marginBottom: footer ? 0 : mmToPx(margins.bottom),
        contentMarginTop: 0, contentMarginBottom: footer ? mmToPx(footer.gap) : 0,
        pageGap: 24, pageGapBorderSize: 1, pageGapBorderColor: "#d4d4d8", pageBreakBackground: "#f4f4f5",
        headerLeft: "", headerRight: "", footerRight: "",
        footerLeft: footer ? imageHtml(footer.src, width, footerHeight) : "",
        customHeader: header ? { 1: { headerLeft: imageHtml(header.src, width, headerHeight), headerRight: "" } } : {},
      }),
    ],
    content: draft ?? content ?? "<p></p>",
    onUpdate: ({ editor }) => { draft = editor.getJSON(); onChange?.(draft); },
    editorProps: { attributes: { class: "doc-body focus:outline-none", spellcheck: "false" }, transformPastedHTML: cleanPastedHtml },
  });

  // Gambar selebar kertas: keluar dari margin kiri, menempel tepi atas/bawah
  const bleed = `margin-left: -${left}px; width: ${width}px; max-width: none;`;
  const css = [
    header ? `.doc-body .rm-first-page-header { padding-top: 0 !important; padding-bottom: ${mmToPx(header.gap)}px !important; max-height: none !important; ${bleed} }
.doc-body .rm-first-page-header .rm-page-header-left { margin: 0; float: none; }` : "",
    // Pembungkus gambar milik paket inline → menyisakan celah garis dasar di bawah gambar
    `.doc-body .rm-page-header-left, .doc-body .rm-page-footer-left { display: block !important; line-height: 0; }
.doc-body .rm-page-footer-content, .doc-body .rm-page-header-content { line-height: 0; }
.doc-body .rm-page-footer-right, .doc-body .rm-page-header-right { display: none; }`,
    footer ? `.doc-body .rm-page-footer { padding-bottom: 0 !important; max-height: none !important; width: ${width}px; max-width: none; }
.doc-body .rm-page-footer-left { float: none; margin: 0; }` : "",
  ].join("\n");

  return (
    <div className="overflow-auto rounded-lg border border-border bg-zinc-100 p-4">
      <style>{documentBodyCss(".doc-body", font) + css}</style>
      <EditorContent editor={editor} className="mx-auto w-fit bg-white shadow" />
    </div>
  );
}
