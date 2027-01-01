"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { ImageIcon, X } from "lucide-react";
import { saveLetterConfigAction, type LetterConfig } from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { MediaPicker, type MediaItem } from "@/components/media/media-picker";
import { CanSave } from "@/components/dashboard/permission-context";
import { Combobox } from "@/components/ui/combobox";
import { FONT_OPTIONS, type FontPair } from "@/lib/fonts";

const PAPER_SIZES = ["A4", "F4", "Letter"] as const;

// Lebar gambar kop/footer: ideal = lebar kertas pada 300 DPI, minimal = 2× lebar kertas di layar (96 DPI)
const PAPER: Record<string, { label: string; ideal: number; min: number }> = {
  A4:     { label: "A4",         ideal: 2480, min: 1588 },
  F4:     { label: "F4 / Folio", ideal: 2539, min: 1626 },
  Letter: { label: "Letter",     ideal: 2550, min: 1632 },
};
const mmKePx = (mm: number) => Math.round((Number(mm) || 0) * 300 / 25.4);

const FORMAT_VARS = [
  { var: "{number}",      desc: "Nomor urut (padding dari pengaturan)" },
  { var: "{number:3}",    desc: "Nomor urut 3 digit: 001" },
  { var: "{type_code}",   desc: "Kode jenis surat (dari Jenis Surat)" },
  { var: "{org_code}",    desc: "Kode organisasi (diisi di bawah)" },
  { var: "{issuer_code}", desc: "Kode divisi pengeluar surat (dipilih saat buat surat)" },
  { var: "{day}",         desc: "Tanggal surat 2 digit: 01–31" },
  { var: "{month_roman}", desc: "Bulan Romawi: I–XII" },
  { var: "{month}",       desc: "Bulan angka 2 digit: 01–12" },
  { var: "{year}",        desc: "Tahun 4 digit: 2026" },
  { var: "{year:2}",      desc: "Tahun 2 digit: 26" },
];

type Props = {
  slug:          string;
  initialConfig: LetterConfig;
  isAdmin:       boolean;
  brand:         FontPair;
  contactCity:   string;   // kota dari settings kontak — ditampilkan sebagai placeholder hint
};

export function LetterConfigClient({ slug, initialConfig, isAdmin, contactCity, brand }: Props) {
  const [config, setConfig]   = useState<LetterConfig>(initialConfig);
  const [error, setError]     = useState("");
  const [saved, setSaved]     = useState(false);
  const [pending, startTransition] = useTransition();

  // State MediaPicker
  const [pickerFor, setPickerFor] = useState<"header" | "footer" | null>(null);

  function set<K extends keyof LetterConfig>(key: K, value: LetterConfig[K]) {
    setConfig((c) => ({ ...c, [key]: value }));
    setSaved(false);
  }

  function handleMediaSelect(media: MediaItem) {
    if (pickerFor === "header") set("header_image_url", media.url);
    if (pickerFor === "footer") set("footer_image_url", media.url);
    setPickerFor(null);
  }

  function handleSave() {
    setError("");
    setSaved(false);
    if (!config.number_format.trim()) {
      setError("Format nomor wajib diisi.");
      return;
    }
    startTransition(async () => {
      const res = await saveLetterConfigAction(slug, {
        ...config,
        margin_top:     Number(config.margin_top),
        margin_right:   Number(config.margin_right),
        margin_bottom:  Number(config.margin_bottom),
        margin_left:    Number(config.margin_left),
        header_gap:     Number(config.header_gap ?? 6),
        footer_gap:     Number(config.footer_gap ?? 6),
        number_padding: Number(config.number_padding),
      });
      if (res.success) {
        setSaved(true);
      } else {
        setError(res.error);
      }
    });
  }

  const fieldCls = "w-full mt-0.5 rounded border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-60";

  // Komponen reusable untuk image picker field
  function ImagePickerField({
    label,
    value,
    field,
    hint,
  }: {
    label: string;
    value: string | null;
    field: "header" | "footer";
    hint?: string;
  }) {
    return (
      <div>
        <label className="text-xs text-muted-foreground">{label}</label>
        {value ? (
          <div className="mt-1 relative rounded-md border border-border overflow-hidden bg-muted/10">
            <div className="relative w-full h-20">
              <Image
                src={value}
                alt={label}
                fill
                sizes="(max-width: 600px) 100vw, 400px"
                className="object-contain object-center"
              />
            </div>
            <div className="flex items-center justify-between px-3 py-1.5 border-t border-border bg-background">
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => setPickerFor(field)}
                className="text-xs text-primary hover:underline disabled:opacity-60"
              >
                Ganti Gambar
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => set(field === "header" ? "header_image_url" : "footer_image_url", null)}
                  className="text-muted-foreground hover:text-destructive"
                  title="Hapus gambar"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={!isAdmin}
            onClick={() => setPickerFor(field)}
            className="mt-1 w-full rounded-md border border-dashed border-border py-4 flex flex-col items-center gap-1.5 text-muted-foreground hover:bg-muted/20 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <ImageIcon className="h-5 w-5" />
            <span className="text-xs">Pilih dari Media Library</span>
          </button>
        )}
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </div>
    );
  }

  const paper = PAPER[config.paper_size] ?? PAPER.A4;

  return (
    <>
      {/* MediaPicker dialog */}
      <MediaPicker
        slug={slug}
        open={pickerFor !== null}
        onClose={() => setPickerFor(null)}
        onSelect={handleMediaSelect}
        module="letters"
        accept={["image/"]}
      />

      <div className="space-y-8">

        {/* ── Kop Surat ── */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold border-b border-border pb-2">Kop Surat</h2>

          <div className="grid grid-cols-2 gap-4">
            <ImagePickerField
              label="Gambar Header (Kop Surat)"
              value={config.header_image_url}
              field="header"
              hint={`Halaman pertama saja. Lebar ideal ${paper.ideal} px.`}
            />
            <ImagePickerField
              label="Gambar Footer"
              value={config.footer_image_url}
              field="footer"
              hint={`Di bawah setiap halaman. Lebar ideal ${paper.ideal} px.`}
            />
          </div>

          <div className="rounded-md border border-border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1.5">
            <p className="font-medium text-foreground">Ukuran gambar kop dan footer untuk kertas {paper.label}</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Lebar ideal <strong>{paper.ideal} px</strong>, minimal <strong>{paper.min} px</strong>. Gambar yang lebih kecil akan diperbesar sehingga buram.</li>
              <li>Tinggi bebas mengikuti desain, misalnya kop {paper.ideal} × 350 px dan footer {paper.ideal} × 240 px.</li>
              <li>
                Gambar menempel sampai tepi kertas, jadi beri ruang kosong di dalam desain. Agar sejajar dengan isi surat:
                kiri <strong>{mmKePx(config.margin_left)} px</strong>, kanan <strong>{mmKePx(config.margin_right)} px</strong>
                {" "}(pada lebar {paper.ideal} px, mengikuti margin di bawah).
              </li>
              <li>Buat dari file desain asli. Memperbesar gambar kecil tidak membuatnya tajam.</li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground">Ukuran Kertas Default</label>
              <select
                disabled={!isAdmin}
                value={config.paper_size}
                onChange={(e) => set("paper_size", e.target.value as LetterConfig["paper_size"])}
                className={fieldCls}
              >
                {PAPER_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {PAPER[s]?.label ?? s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="grid gap-4 sm:grid-cols-2">
              {([["doc_heading_font", "Font judul dokumen", brand.heading], ["doc_body_font", "Font teks dokumen", brand.body]] as const).map(([key, label, brandFont]) => (
                <div key={key}>
                  <label className="text-xs text-muted-foreground mb-1 block">{label}</label>
                  <Combobox
                    options={[{ value: "brand", label: `Ikuti brand (${brandFont})` }, ...FONT_OPTIONS]}
                    value={config[key] || "brand"}
                    onValueChange={(v) => set(key, v && v !== "brand" ? v : "")}
                    disabled={!isAdmin}
                  />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Dipakai surat, laporan, notulen, dan program kerja. Dokumen yang sudah ditandatangani tidak berubah.</p>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Margin (mm)</label>
            <div className="grid grid-cols-4 gap-3">
              {(["margin_top", "margin_right", "margin_bottom", "margin_left"] as const).map((field) => (
                <div key={field}>
                  <label className="text-xs text-muted-foreground">
                    {field === "margin_top" ? "Atas" : field === "margin_right" ? "Kanan" : field === "margin_bottom" ? "Bawah" : "Kiri"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    disabled={!isAdmin}
                    value={config[field]}
                    onChange={(e) => set(field, Number(e.target.value))}
                    className={fieldCls}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(["header_gap", "footer_gap"] as const).map((field) => (
              <div key={field}>
                <label className="text-xs text-muted-foreground">
                  {field === "header_gap" ? "Jarak kop ke isi (mm)" : "Jarak isi ke footer (mm)"}
                </label>
                <input type="number" min="0" max="60" disabled={!isAdmin} value={config[field] ?? 6}
                  onChange={(e) => set(field, Number(e.target.value))} className={fieldCls} />
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Gambar kop dan footer menempel di tepi kertas selebar halaman. Margin atas dipakai mulai halaman 2;
            margin bawah diganti jarak footer bila footer ada.
          </p>
        </section>

        {/* ── Format Tanggal ── */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold border-b border-border pb-2">Format Tanggal Surat</h2>

          <div>
            <label className="text-xs text-muted-foreground">
              Kota Surat
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={config.letter_city ?? ""}
              onChange={(e) => set("letter_city", e.target.value || null)}
              placeholder={contactCity ? `Otomatis: ${contactCity}` : "mis. Yogyakarta"}
              className={fieldCls}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Nama kota yang tampil sebelum tanggal surat, mis.{" "}
              <span className="font-mono">Yogyakarta, 16 April 2026</span>.
              {contactCity
                ? <> Kosongkan untuk menggunakan kota dari kontak (<strong>{contactCity}</strong>).</>
                : <> Kosongkan untuk menggunakan kota dari <a href="settings/contact" className="underline">settings kontak</a>.</>
              }
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1.5">Format Tanggal Default</p>
            <div className="space-y-2">
              {([
                { val: "masehi",       label: "Masehi saja",        hint: "Yogyakarta, 16 April 2026" },
                { val: "masehi_hijri", label: "Masehi + Hijriah",   hint: "Yogyakarta, 16 April 2026 M\n27 Syawal 1447 H" },
              ] as const).map(({ val, label, hint }) => (
                <label key={val} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="date_format"
                    disabled={!isAdmin}
                    checked={config.date_format === val}
                    onChange={() => set("date_format", val)}
                    className="accent-primary mt-0.5"
                  />
                  <div>
                    <span className="text-sm">{label}</span>
                    <p className="text-xs text-muted-foreground font-mono whitespace-pre">{hint}</p>
                  </div>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Jenis surat dapat menggunakan format berbeda — setting ini berlaku sebagai default.
            </p>
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Penyesuaian Kalender Hijriah</label>
            <select
              disabled={!isAdmin}
              value={config.hijri_offset}
              onChange={(e) => set("hijri_offset", Number(e.target.value))}
              className={fieldCls}
            >
              <option value={-1}>-1 (mundur 1 hari dari kalkulasi internasional)</option>
              <option value={0}>0 (sesuai kalkulasi Umm al-Qura)</option>
              <option value={1}>+1 (maju 1 hari dari kalkulasi internasional)</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              Sesuaikan jika kalender pemerintah RI berbeda dari kalkulasi internasional.
              Berlaku untuk semua surat yang menggunakan format tanggal Masehi + Hijriah.
            </p>
          </div>
        </section>

        {/* ── Format Nomor Surat ── */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold border-b border-border pb-2">Format Nomor Surat</h2>

          <div>
            <label className="text-xs text-muted-foreground">Kode Organisasi</label>
            <input
              type="text"
              disabled={!isAdmin}
              value={config.org_code}
              onChange={(e) => set("org_code", e.target.value)}
              placeholder="mis. IKPMJogja"
              className={fieldCls}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Digunakan sebagai variabel <code className="font-mono">{"{org_code}"}</code> di format nomor.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground">Padding Nomor Urut (digit)</label>
              <input
                type="number"
                min="1"
                max="6"
                disabled={!isAdmin}
                value={config.number_padding}
                onChange={(e) => set("number_padding", Number(e.target.value))}
                className={fieldCls}
              />
              <p className="text-xs text-muted-foreground mt-1">
                2 → <code className="font-mono">01</code>, 3 → <code className="font-mono">001</code>
              </p>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground">
              Template Format Nomor <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              disabled={!isAdmin}
              value={config.number_format}
              onChange={(e) => set("number_format", e.target.value)}
              placeholder="{number}/{type_code}/{org_code}/{month_roman}/{year}"
              className={`${fieldCls} font-mono`}
            />
            {config.number_format && (
              <p className="text-xs text-muted-foreground mt-1">
                Contoh output:{" "}
                <code className="font-mono">
                  {config.number_format
                    .replace(/\{number:\d+\}/g, "001")
                    .replace(/\{number\}/g, "01".padStart(config.number_padding, "0"))
                    .replace(/\{type_code\}/g, "UD")
                    .replace(/\{org_code\}/g, config.org_code || "ORG")
                    .replace(/\{issuer_code\}/g, "SEKR")
                    .replace(/\{day\}/g, "09")
                    .replace(/\{month_roman\}/g, "IV")
                    .replace(/\{month\}/g, "04")
                    .replace(/\{year:2\}/g, "26")
                    .replace(/\{year\}/g, "2026")}
                </code>
              </p>
            )}
          </div>

          {/* Referensi variabel */}
          <div className="rounded-lg border border-border bg-muted/10 p-4">
            <p className="text-xs font-medium mb-2">Variabel yang tersedia:</p>
            <div className="space-y-1">
              {FORMAT_VARS.map((v) => (
                <div key={v.var} className="flex gap-2 text-xs">
                  <code className="font-mono text-primary w-28 shrink-0">{v.var}</code>
                  <span className="text-muted-foreground">{v.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Actions */}
        {error && <p className="text-sm text-destructive">{error}</p>}
        {saved && <p className="text-sm text-green-600">Pengaturan berhasil disimpan.</p>}

        {isAdmin && (
          <CanSave module="surat"><button
            type="button"
            onClick={handleSave}
            disabled={pending}
            className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {pending ? "Menyimpan..." : "Simpan Pengaturan"}
          </button></CanSave>
        )}
      </div>
    </>
  );
}
