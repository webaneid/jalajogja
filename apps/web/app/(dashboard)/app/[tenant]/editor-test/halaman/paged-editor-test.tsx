"use client";

import { useState } from "react";
import { DocumentEditor } from "@/components/document/document-editor";
import type { Paper } from "@/lib/document-style";

const KOP = `<div style="text-align:center;border-bottom:3px solid #000;padding-bottom:6px;margin-bottom:12px;font-family:'Times New Roman'"><div style="font-size:16pt;font-weight:bold">CONTOH KOP SURAT</div><div style="font-size:10pt">Jalan Contoh No. 1</div></div>`;

export function PagedEditorTest() {
  const [paper, setPaper] = useState<Paper>("A4");
  const [kop, setKop] = useState(true);
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-xl font-semibold">Uji Editor Berhalaman</h1>
        <select className="rounded-md border border-input bg-background px-2 py-1 text-sm" value={paper} onChange={(e) => setPaper(e.target.value as Paper)}>
          <option value="A4">A4</option><option value="F4">F4</option><option value="Letter">Letter</option>
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={kop} onChange={(e) => setKop(e.target.checked)} /> Kop surat</label>
      </div>
      <p className="text-sm text-muted-foreground">Halaman uji coba — tempel surat dari Word di sini. Tidak ada yang disimpan.</p>
      <DocumentEditor key={String(kop)} paper={paper} headerHtml={kop ? KOP : ""} margins={{ top: 20, right: 20, bottom: 20, left: 25 }} />
    </div>
  );
}
