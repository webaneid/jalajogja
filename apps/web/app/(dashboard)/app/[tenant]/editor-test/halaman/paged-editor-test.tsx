"use client";

import { useState } from "react";

import { DocumentEditor } from "@/components/document/document-editor";
import type { Margins, Paper } from "@/lib/document-style";

// Kop dan footer contoh (SVG) bila tenant belum punya gambar
const contoh = (h: number, warna: string, teks: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="${h}"><rect width="2100" height="${h}" fill="${warna}"/><text x="1050" y="${h / 2 + 24}" font-size="72" font-family="serif" text-anchor="middle" fill="#fff">${teks}</text></svg>`)}`;

const inputCls = "w-20 rounded-md border border-input bg-background px-2 py-1 text-sm";

export function PagedEditorTest({ margins: initial, kopUrl, footerUrl }: { margins: Margins; kopUrl: string; footerUrl: string }) {
  const [paper, setPaper] = useState<Paper>("A4");
  const [margins, setMargins] = useState(initial);
  const [kop, setKop] = useState({ on: true, src: kopUrl || contoh(330, "#1e3a5f", "CONTOH KOP SURAT"), gap: 6 });
  const [foot, setFoot] = useState({ on: true, src: footerUrl || contoh(180, "#6b7280", "Contoh footer"), gap: 6 });

  function pick(file: File | undefined, set: (src: string) => void) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set(String(reader.result));
    reader.readAsDataURL(file);
  }

  const number = (label: string, value: number, set: (n: number) => void) => (
    <label className="flex items-center gap-1 text-sm">{label}
      <input type="number" min={0} max={80} className={inputCls} value={value}
        onChange={(e) => set(Math.min(80, Math.max(0, Number(e.target.value) || 0)))} />
    </label>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">Uji Editor Berhalaman</h1>
      <div className="space-y-2 rounded-lg border border-border p-3">
        <div className="flex flex-wrap items-center gap-3">
          <select className="rounded-md border border-input bg-background px-2 py-1 text-sm" value={paper} onChange={(e) => setPaper(e.target.value as Paper)}>
            <option value="A4">A4</option><option value="F4">F4</option><option value="Letter">Letter</option>
          </select>
          <span className="text-sm text-muted-foreground">Margin (mm):</span>
          {number("Atas", margins.top, (top) => setMargins({ ...margins, top }))}
          {number("Bawah", margins.bottom, (bottom) => setMargins({ ...margins, bottom }))}
          {number("Kiri", margins.left, (left) => setMargins({ ...margins, left }))}
          {number("Kanan", margins.right, (right) => setMargins({ ...margins, right }))}
        </div>
        {([["Kop surat", kop, setKop], ["Footer", foot, setFoot]] as const).map(([label, v, set]) => (
          <div key={label} className="flex flex-wrap items-center gap-3">
            <label className="flex w-28 items-center gap-2 text-sm">
              <input type="checkbox" checked={v.on} onChange={(e) => set({ ...v, on: e.target.checked })} /> {label}
            </label>
            {number("Jarak ke isi (mm)", v.gap, (gap) => set({ ...v, gap }))}
            <input type="file" accept="image/png,image/jpeg" aria-label={`Gambar ${label}`} className="text-xs"
              onChange={(e) => pick(e.target.files?.[0], (src) => set({ ...v, src, on: true }))} />
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Halaman uji coba — tempel surat dari Word di sini. Yang dipertahankan hanya teks, <b>tebal</b>, <i>miring</i>, daftar, dan tabel.
        Margin atas berlaku mulai halaman 2 bila kop menyala; margin bawah diganti jarak footer bila footer menyala. Tidak ada yang disimpan.
      </p>
      <DocumentEditor paper={paper} margins={margins}
        header={kop.on ? { src: kop.src, gap: kop.gap } : null}
        footer={foot.on ? { src: foot.src, gap: foot.gap } : null} />
    </div>
  );
}
