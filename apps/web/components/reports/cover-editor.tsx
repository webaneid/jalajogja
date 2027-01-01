"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ReportCover } from "@jalajogja/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaPicker } from "@/components/media/media-picker";
import { COVER_DESIGNS, COVER_TEXT_KEYS, coverCss, coverHtml, type CoverDesign, type CoverProps } from "@/lib/report-cover";
import type { ReportField } from "@/lib/report-fields";
import { fontFaceCss, fontVars, type FontPair } from "@/lib/fonts";
import { saveReportAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

type Image = { id: string; url: string } | null;

/** Halaman sampul yang diperkecil; isinya sama dengan yang dicetak. */
function Preview({ props, paper, color, width, fonts }: { props: CoverProps; paper: { w: number; h: number }; color: string; width: number; fonts: FontPair }) {
  const full = (paper.w * 96) / 25.4;
  const scale = width / full;
  const html = `<!DOCTYPE html><html><head><style>${fontFaceCss([fonts.heading, fonts.body])}${fontVars(fonts)}*{box-sizing:border-box;margin:0;padding:0}body{overflow:hidden}${coverCss(paper.w, paper.h, color)}</style></head><body>${coverHtml(props)}</body></html>`;
  return (
    <div style={{ width, height: ((paper.h * 96) / 25.4) * scale }} className="relative overflow-hidden rounded border border-border bg-white">
      <iframe title="Pratinjau sampul" sandbox="" srcDoc={html} tabIndex={-1}
        style={{ width: full, height: (paper.h * 96) / 25.4, transform: `scale(${scale})`, transformOrigin: "top left", border: 0 }}
        className="pointer-events-none absolute left-0 top-0" />
    </div>
  );
}

export function CoverEditor({ slug, reportId, editable, fields, auto, saved, cover, paper, color, fonts, logo, defaultPhoto, initialPhoto, initialCustom }: {
  slug: string; reportId: string; editable: boolean; fields: ReportField[];
  auto: Record<string, string>; saved: Record<string, string>; cover: ReportCover | null;
  paper: { w: number; h: number }; color: string; fonts: FontPair; logo: string | null;
  defaultPhoto: string | null; initialPhoto: Image; initialCustom: Image;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, saved[f.key] ?? auto[f.key] ?? ""])));
  const [design, setDesign] = useState<CoverDesign>((COVER_DESIGNS.find((d) => d.id === cover?.design)?.id) ?? "1");
  const [focus, setFocus] = useState(cover?.focus ?? 50);
  const [photo, setPhoto] = useState<Image>(initialPhoto);
  const [custom, setCustom] = useState<Image>(initialCustom);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const ideal = { w: Math.round((paper.w / 25.4) * 300), h: Math.round((paper.h / 25.4) * 300) };

  const text = Object.fromEntries(COVER_TEXT_KEYS.map((k) => [k, values[k] ?? ""])) as CoverProps["text"];
  const props = (d: CoverDesign): CoverProps => ({ design: d, logo, photo: photo?.url ?? defaultPhoto, custom: custom?.url ?? null, focus, text });

  function save() {
    if (design === "custom" && !custom) { toast.error("Unggah dulu gambar sampulnya."); return; }
    start(async () => {
      const patch = Object.fromEntries(fields.map((f) => [f.key, values[f.key] === (auto[f.key] ?? "") ? null : values[f.key] ?? ""]));
      const res = await saveReportAction(slug, reportId, { fields: patch, cover: { design, photoId: photo?.id ?? null, customId: custom?.id ?? null, focus } });
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Sampul tersimpan");
      router.refresh();
    });
  }

  async function upload(f: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch(`/api/reports/${reportId}/cover?slug=${slug}`, { method: "POST", body: form });
      const data = await res.json().catch(() => ({})) as { id?: string; url?: string; width?: number; height?: number; error?: string };
      if (!res.ok || !data.id || !data.url) { toast.error(data.error ?? "Gagal mengunggah."); return; }
      setCustom({ id: data.id, url: data.url });
      const off = Math.abs(data.width! / data.height! - paper.w / paper.h) > 0.03;
      if (off) toast.warning("Bentuk gambar berbeda dari kertas, tepinya akan terpotong.");
      else if (data.width! < 1600) toast.warning("Gambar agak kecil, hasil cetak bisa kurang tajam.");
      else toast.success("Terunggah. Tekan Simpan Sampul.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <fieldset disabled={!editable || pending} className="min-w-0 flex-1 space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {COVER_DESIGNS.map((d) => (
            <button key={d.id} type="button" onClick={() => setDesign(d.id)} aria-pressed={design === d.id}
              className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-2 ${design === d.id ? "border-primary" : "border-transparent hover:border-border"}`}>
              {d.id === "custom" && !custom
                ? <span style={{ width: 150, height: (150 * paper.h) / paper.w }} className="flex items-center justify-center rounded border border-dashed border-border text-2xl text-muted-foreground">+</span>
                : <Preview fonts={fonts} props={props(d.id)} paper={paper} color={color} width={150} />}
              <span className="text-sm font-medium">{d.label}</span>
              <span className="text-center text-xs text-muted-foreground">{d.hint}</span>
            </button>
          ))}
        </div>

        {design === "custom" ? (
          <div className="space-y-2 rounded-lg border border-border p-4">
            <p className="text-sm font-medium">Ukuran yang pas: {ideal.w} × {ideal.h} px</p>
            <p className="text-xs text-muted-foreground">
              {paper.w} × {paper.h} mm (mengikuti kertas Surat), berdiri, JPG/PNG/WebP, maksimal 15 MB. Teks dan logo sudah harus ada di gambar.
            </p>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
            <Button type="button" variant="outline" disabled={uploading} onClick={() => file.current?.click()}>
              {uploading ? "Mengunggah..." : custom ? "Ganti gambar" : "Unggah sampul"}
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-sm font-medium">Foto sampul</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" onClick={() => setPicking(true)}>Pilih foto</Button>
                {photo && <button type="button" className="text-sm underline" onClick={() => setPhoto(null)}>Pakai foto kegiatan pertama</button>}
                <label className="flex items-center gap-2 text-sm">
                  Geser fokus
                  <input type="range" min={0} max={100} value={focus} onChange={(e) => setFocus(Number(e.target.value))} />
                </label>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="flex flex-col gap-1.5 text-sm font-medium">
                  {f.label}
                  <Input type={f.kind === "date" ? "date" : "text"} maxLength={300} value={values[f.key] ?? ""}
                    onChange={(e) => setValues((all) => ({ ...all, [f.key]: e.target.value }))} />
                </label>
              ))}
            </div>
          </>
        )}

        {editable && <Button type="button" onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan Sampul"}</Button>}
      </fieldset>

      <div className="space-y-2 lg:sticky lg:top-4">
        <p className="text-sm font-medium">Pratinjau</p>
        <Preview fonts={fonts} props={props(design)} paper={paper} color={color} width={420} />
      </div>

      <MediaPicker slug={slug} open={picking} onClose={() => setPicking(false)} accept={["image/"]}
        onSelect={(m) => setPhoto({ id: m.id, url: m.variants?.large ?? m.variants?.medium ?? m.url })} />
    </div>
  );
}
