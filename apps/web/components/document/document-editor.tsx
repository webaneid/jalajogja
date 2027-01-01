"use client";

// Editor dokumen berhalaman (kertas nyata). docs/rencana-editor-dokumen.md
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor , type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import { PaginationPlus } from "tiptap-pagination-plus";
import { TableKitPlus } from "tiptap-table-plus";
import { MediaImage } from "@/components/editor/media-image-ext";
import { GalleryBlock } from "@/components/editor/gallery-block-ext";
import { RelatedLinkBlock } from "@/components/editor/related-link-ext";
import { FieldLabel, FieldList, FieldRow, FieldValue } from "./field-nodes";
import { DocPart, DocPartGuard, PageBreak, stripParts, withParts } from "./page-nodes";
import { DocumentToolbar } from "./document-toolbar";
import { documentBodyCss, EDITOR_ONLY_CSS, mmToPx, PAPERS, type Margins, type Paper } from "@/lib/document-style";
import { cleanPastedHtml } from "@/lib/paste-clean";
import { DEFAULT_FONT, fontFaceCss, type FontPair } from "@/lib/fonts";

export type PageImage = { src: string; gap: number }; // gap = jarak ke isi (mm)

export type DocumentEditorProps = {
  /** JSON Tiptap (string) atau teks lama. */
  content?: string | null;
  onChange?: (json: string) => void;
  paper: Paper;
  margins: Margins;
  fonts?: FontPair;
  header?: PageImage | null;  // kop: halaman 1, menempel tepi atas selebar kertas
  footer?: PageImage | null;  // tiap halaman, menempel tepi bawah selebar kertas
  /** HTML (sudah di-escape) di atas dan di bawah isi — tampil di kertas, tidak ikut disimpan. */
  before?: string;
  after?: string;
  extraCss?: string;
  editable?: boolean;
  toolbar?: boolean;
  tools?: (editor: Editor) => React.ReactNode;   // tombol tambahan milik modul pemakai
};

type Doc = { type?: string; content?: Doc[]; text?: string; [k: string]: unknown };

function parse(content: string | null | undefined): Doc {
  if (!content?.trim()) return { type: "doc", content: [{ type: "paragraph" }] };
  try {
    const json = JSON.parse(content) as Doc;
    if (json?.type === "doc") return json;
  } catch { /* teks biasa lama */ }
  return { type: "doc", content: content.split("\n").map((t) => ({ type: "paragraph", ...(t ? { content: [{ type: "text", text: t }] } : {}) })) };
}

/** Tinggi gambar harus diketahui SEBELUM paginasi mengukur — dihitung dari rasio aslinya. */
function useImageHeight(src: string | undefined, width: number) {
  const [result, setResult] = useState<{ key: string; height: number } | null>(null);
  const key = `${width}|${src}`;
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => setResult({ key: `${width}|${src}`, height: img.naturalWidth ? (width * img.naturalHeight) / img.naturalWidth : 0 });
    img.onerror = () => setResult({ key: `${width}|${src}`, height: 0 });
    img.src = src;
  }, [src, width]);
  if (!src) return 0;
  return result?.key === key ? result.height : null;
}

const DEFAULT_PAIR: FontPair = { heading: DEFAULT_FONT, body: DEFAULT_FONT };

/** Font harus terpasang SEBELUM paginasi mengukur, kalau tidak pemenggalan halaman beda dari PDF. */
function useFontsReady({ heading, body }: FontPair) {
  const [ready, setReady] = useState("");
  const key = `${heading}|${body}`;
  useEffect(() => {
    const faces = [heading, body].flatMap((f) => ["400", "700", "italic 400"].map((w) => document.fonts.load(`${w} 11pt "${f}"`)));
    void Promise.allSettled(faces).then(() => setReady(`${heading}|${body}`));
  }, [heading, body]);
  return ready === key;
}

const imageHtml = (src: string, width: number, height: number) =>
  `<img src="${src.replace(/"/g, "%22")}" alt="" style="display:block;width:${width}px;height:${height}px;max-width:none">`;

export function DocumentEditor(props: DocumentEditorProps) {
  const width = mmToPx(PAPERS[props.paper].w);
  const headerHeight = useImageHeight(props.header?.src, width);
  const footerHeight = useImageHeight(props.footer?.src, width);
  const [fullscreen, setFullscreen] = useState(false);
  // Isi terakhir milik instance INI — bertahan saat halaman dipasang ulang (ganti kertas/margin/kop)
  const latest = useRef(props.content);
  const emitted = useRef(props.content);
  if (props.content !== emitted.current) { latest.current = props.content; emitted.current = props.content; }
  const fonts = props.fonts ?? DEFAULT_PAIR;
  const fontsReady = useFontsReady(fonts);

  if (headerHeight === null || footerHeight === null || !fontsReady) return (
    <>
      <style>{fontFaceCss([fonts.heading, fonts.body])}</style>
      <p className="p-6 text-sm text-muted-foreground">Menyiapkan halaman…</p>
    </>
  );
  // Paket paginasi tidak menerima pergantian kop/footer yang andal → pasang ulang bila berubah
  const key = JSON.stringify([fonts, props.paper, props.margins, props.header?.src.slice(-60), props.header?.gap, props.footer?.src.slice(-60), props.footer?.gap]);
  return (
    <Pages key={key} {...props} headerHeight={headerHeight} footerHeight={footerHeight}
      latest={latest} emitted={emitted} fullscreen={fullscreen} onFullscreen={() => setFullscreen((v) => !v)} />
  );
}

type PagesProps = DocumentEditorProps & {
  headerHeight: number; footerHeight: number; fullscreen: boolean; onFullscreen: () => void;
  latest: React.RefObject<string | null | undefined>; emitted: React.RefObject<string | null | undefined>;
};

function Pages({ content, onChange, paper, margins, fonts = DEFAULT_PAIR, header, footer, headerHeight, footerHeight,
  before = "", after = "", extraCss = "", editable = true, toolbar = true, latest, emitted, fullscreen, onFullscreen, tools }: PagesProps) {
  const width = mmToPx(PAPERS[paper].w);
  const left = mmToPx(margins.left);
  const shown = useRef(latest.current);

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      // trailingNode MATI: ia menambah paragraf setelah blok tanda tangan, DocPartGuard memindahkannya → putaran tanpa akhir
      StarterKit.configure({ link: { autolink: false, openOnClick: false }, trailingNode: false }), // autolink salah mengenali {{variabel}}
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle, Color, Highlight.configure({ multicolor: true }),
      MediaImage.configure({ inline: false, allowBase64: false }),
      GalleryBlock, RelatedLinkBlock,
      TableKitPlus,
      DocPart, DocPartGuard, PageBreak,
      FieldList, FieldRow, FieldLabel, FieldValue,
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
    content: withParts(parse(latest.current), before, after),
    onUpdate: ({ editor }) => {
      const json = JSON.stringify(stripParts(editor.getJSON() as Doc));
      if (json === latest.current) return;
      latest.current = emitted.current = shown.current = json;
      onChange?.(json);
    },
    editorProps: { attributes: { class: "doc-body focus:outline-none", spellcheck: "false" }, transformPastedHTML: cleanPastedHtml },
  });

  useEffect(() => { editor?.setEditable(editable); }, [editor, editable]);

  // Isi diganti dari luar (mis. memilih template)
  useEffect(() => {
    if (!editor || content === shown.current) return;
    shown.current = content;
    editor.commands.setContent(withParts(parse(content), before, after));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, content]);

  // Identitas / tanda tangan berubah mengikuti isian form
  useEffect(() => {
    if (!editor) return;
    const tr = editor.state.tr;
    editor.state.doc.forEach((node, pos) => {
      if (node.type.name !== "docPart") return;
      const html = node.attrs.slot === "head" ? before : after;
      if (node.attrs.html !== html) tr.setNodeMarkup(pos, undefined, { ...node.attrs, html });
    });
    if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
  }, [editor, before, after]);

  // Gambar selebar kertas: kop keluar dari margin kiri; wadah footer sudah selebar kertas
  const css = [
    header ? `.doc-body .rm-first-page-header { padding-top: 0 !important; padding-bottom: ${mmToPx(header.gap)}px !important; max-height: none !important; margin-left: -${left}px; width: ${width}px; max-width: none; }
.doc-body .rm-first-page-header .rm-page-header-left { margin: 0; float: none; }` : "",
    // Pembungkus gambar milik paket inline → menyisakan celah garis dasar di bawah gambar
    `.doc-body .rm-page-header-left, .doc-body .rm-page-footer-left { display: block !important; line-height: 0; }
.doc-body .rm-page-footer-content, .doc-body .rm-page-header-content { line-height: 0; }
.doc-body .rm-page-footer-right, .doc-body .rm-page-header-right { display: none; }`,
    footer ? `.doc-body .rm-page-footer { padding-bottom: 0 !important; max-height: none !important; width: ${width}px; max-width: none; }
.doc-body .rm-page-footer-left { float: none; margin: 0; }` : "",
  ].join("\n");

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 overflow-auto bg-zinc-100" : "rounded-lg border border-border bg-zinc-100"}>
      <style>{documentBodyCss(".doc-body", fonts) + EDITOR_ONLY_CSS + css + extraCss}</style>
      {toolbar && editable && editor && <DocumentToolbar editor={editor} fullscreen={fullscreen} onFullscreen={onFullscreen} extra={tools?.(editor)} />}
      {/* Tanpa wadah gulir sendiri di mode biasa, supaya toolbar tetap menempel saat halaman digulir */}
      <div className="overflow-x-auto p-4">
        <EditorContent editor={editor} className="mx-auto w-fit bg-white shadow" />
      </div>
    </div>
  );
}
