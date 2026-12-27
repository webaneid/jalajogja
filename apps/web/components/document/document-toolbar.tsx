"use client";

import { useEffect, useReducer } from "react";
import type { Editor } from "@tiptap/react";
import { FIELD_WIDTHS } from "@/lib/document-fields";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Italic, List, ListOrdered, Maximize2, Minimize2,
  Redo2, Rows3, SeparatorHorizontal, Table as TableIcon, Trash2, Underline as UnderlineIcon, Undo2,
} from "lucide-react";

export function DocumentToolbar({ editor, fullscreen = false, onFullscreen, extra, compact = false }: {
  editor: Editor; fullscreen?: boolean; onFullscreen?: () => void; extra?: React.ReactNode;
  compact?: boolean;   // tanpa ganti halaman, lampiran, dan layar penuh (editor tanpa kertas)
}) {
  // Hanya toolbar yang digambar ulang mengikuti kursor. Menggambar ulang seluruh editor membuat
  // putaran tanpa akhir dengan paket paginasi (ia mengirim transaksi sendiri).
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let frame = 0;
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(refresh); };
    editor.on("transaction", later);
    return () => { editor.off("transaction", later); cancelAnimationFrame(frame); };
  }, [editor]);
  const run = () => editor.chain().focus();
  const button = (label: string, icon: React.ReactNode, onClick: () => void, active = false) => (
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded px-1.5 text-xs hover:bg-muted ${active ? "bg-muted font-semibold" : ""}`}>
      {icon}
    </button>
  );
  const icon = "h-4 w-4";
  const inTable = editor.isActive("table");
  return (
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-0.5 border-b border-border bg-background px-2 py-1">
      {button("Urungkan", <Undo2 className={icon} />, () => run().undo().run())}
      {button("Ulangi", <Redo2 className={icon} />, () => run().redo().run())}
      <span className="mx-1 h-5 w-px bg-border" />
      {button("Tebal", <Bold className={icon} />, () => run().toggleBold().run(), editor.isActive("bold"))}
      {button("Miring", <Italic className={icon} />, () => run().toggleItalic().run(), editor.isActive("italic"))}
      {button("Garis bawah", <UnderlineIcon className={icon} />, () => run().toggleUnderline().run(), editor.isActive("underline"))}
      <span className="mx-1 h-5 w-px bg-border" />
      {button("Rata kiri", <AlignLeft className={icon} />, () => run().setTextAlign("left").run(), editor.isActive({ textAlign: "left" }))}
      {button("Rata tengah", <AlignCenter className={icon} />, () => run().setTextAlign("center").run(), editor.isActive({ textAlign: "center" }))}
      {button("Rata kanan", <AlignRight className={icon} />, () => run().setTextAlign("right").run(), editor.isActive({ textAlign: "right" }))}
      {button("Rata kanan-kiri", <AlignJustify className={icon} />, () => run().setTextAlign("justify").run(), editor.isActive({ textAlign: "justify" }))}
      <span className="mx-1 h-5 w-px bg-border" />
      {button("Daftar berpoin", <List className={icon} />, () => run().toggleBulletList().run(), editor.isActive("bulletList"))}
      {button("Daftar bernomor", <ListOrdered className={icon} />, () => run().toggleOrderedList().run(), editor.isActive("orderedList"))}
      {button("Rincian (label : isian)", <><Rows3 className={icon} /> Rincian</>, () => run().insertFields().run(), editor.isActive("fieldList"))}
      {editor.isActive("fieldList") && FIELD_WIDTHS.map((width, i) => button(
        `Kolom label ${["sempit", "sedang", "lebar"][i]}`, <>{["Sempit", "Sedang", "Lebar"][i]}</>,
        () => run().setFieldWidth(width).run(), editor.isActive("fieldList", { width }),
      ))}
      {button("Sisipkan tabel", <TableIcon className={icon} />, () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run())}
      {inTable && (
        <>
          {button("Tambah baris", <>+ Baris</>, () => run().addRowAfter().run())}
          {button("Tambah kolom", <>+ Kolom</>, () => run().addColumnAfter().run())}
          {button("Hapus baris", <>− Baris</>, () => run().deleteRow().run())}
          {button("Hapus kolom", <>− Kolom</>, () => run().deleteColumn().run())}
          {button("Hapus tabel", <Trash2 className={icon} />, () => run().deleteTable().run())}
        </>
      )}
      {!compact && (
        <>
      <span className="mx-1 h-5 w-px bg-border" />
      {button("Ganti halaman", <><SeparatorHorizontal className={icon} /> Halaman baru</>, () => run().insertContent([{ type: "pageBreak" }, { type: "paragraph" }]).run())}
      {button("Halaman lampiran — tanda tangan surat tetap di atasnya", <>Lampiran</>, () => (
        editor.isActive("pageBreak")
          ? run().updateAttributes("pageBreak", { lampiran: true }).run()
          : run().insertContent([{ type: "pageBreak", attrs: { lampiran: true } }, { type: "paragraph" }]).run()
      ), editor.isActive("pageBreak", { lampiran: true }))}
        </>
      )}
      {extra}
      <span className="ml-auto" />
      {onFullscreen && button(fullscreen ? "Keluar layar penuh" : "Layar penuh", fullscreen ? <Minimize2 className={icon} /> : <Maximize2 className={icon} />, onFullscreen)}
    </div>
  );
}
