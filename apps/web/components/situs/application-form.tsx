"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MARHALAH_LETTER, TYPE_LABELS } from "@/lib/tenant-application";

export type ApplicationDefaults = {
  type: string; name: string; slug: string; refCabangId: string; marhalahYear: string; marhalahPeriod: string;
  position: string; stambuk: string; domain: string; note: string; fileName: string;
};

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

export function ApplicationForm({ defaults, cabang, host }: { defaults: ApplicationDefaults; cabang: { id: string; nama: string }[]; host: string }) {
  const router = useRouter();
  const [v, setV] = useState(defaults);
  const [file, setFile] = useState<File | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ApplicationDefaults>) => setV((x) => ({ ...x, ...patch }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (file && file.size > 8 * 1024 * 1024) { setError("Berkas terlalu besar (PDF maks 5 MB, foto maks 8 MB)."); return; }
    setBusy(true);
    const body = new FormData();
    Object.entries(v).forEach(([k, value]) => body.append(k, value));
    body.append("agreed", String(agreed));
    if (file) body.append("file", file);
    try {
      const res = await fetch("/api/daftar/pengajuan", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { router.push("/mulai"); router.refresh(); return; }
      setError(data.error ?? (res.status === 413 ? "Berkas terlalu besar." : "Gagal mengirim. Coba lagi."));
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Jenis organisasi *">
        <Combobox value={v.type} onValueChange={(type) => set({ type })} placeholder="Pilih jenis..."
          options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
      </Field>

      {v.type === "cabang" && (
        <Field label="PC IKPM *" hint="Yang sudah terdaftar tidak muncul di daftar.">
          <Combobox value={v.refCabangId} placeholder="Cari PC IKPM..." options={cabang.map((c) => ({ value: c.id, label: c.nama }))}
            onValueChange={(refCabangId) => {
              const nama = cabang.find((c) => c.id === refCabangId)?.nama ?? "";
              set({ refCabangId, name: v.name || nama });
            }} />
        </Field>
      )}
      {v.type === "marhalah" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tahun lulus KMI *">
            <Input inputMode="numeric" maxLength={4} required value={v.marhalahYear}
              onChange={(e) => set({ marhalahYear: e.target.value.replace(/\D/g, "") })} />
          </Field>
          {v.marhalahYear === "1999" && (
            <Field label="Awal atau akhir *">
              <Combobox value={v.marhalahPeriod} onValueChange={(marhalahPeriod) => set({ marhalahPeriod })}
                options={[{ value: "awal", label: "Awal" }, { value: "akhir", label: "Akhir" }]} />
            </Field>
          )}
        </div>
      )}

      <Field label="Nama organisasi *">
        <Input required maxLength={150} value={v.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label="Alamat web *" hint={`Website organisasi akan beralamat di ${host}/${v.slug || "nama-anda"}`}>
        <Input required minLength={3} maxLength={20} value={v.slug} placeholder="forbis-jogja"
          onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jabatan Anda *">
          <Input required maxLength={80} value={v.position} placeholder="Ketua / Sekretaris" onChange={(e) => set({ position: e.target.value })} />
        </Field>
        <Field label="Nomor stambuk Anda">
          <Input maxLength={30} value={v.stambuk} onChange={(e) => set({ stambuk: e.target.value })} />
        </Field>
      </div>
      <Field label="Domain sendiri" hint="Kosongkan bila belum punya. Pemasangannya dibantu pengelola.">
        <Input maxLength={100} value={v.domain} placeholder="contoh.or.id" onChange={(e) => set({ domain: e.target.value })} />
      </Field>

      <Field label={v.type === "marhalah" ? "Surat pernyataan Ketua Marhalah *" : "SK dari PP IKPM (boleh dikosongkan)"}
        hint="PDF (maks 5 MB) atau foto (maks 8 MB).">
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full rounded-md border border-border p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5" />
        {defaults.fileName && !file && <p className="text-xs">Sudah terunggah: {defaults.fileName}. Pilih berkas baru untuk mengganti.</p>}
      </Field>
      {v.type === "marhalah" && (
        <details className="rounded-lg border border-border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Contoh surat pernyataan</summary>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs leading-relaxed">{MARHALAH_LETTER}</pre>
          <button type="button" className="btn btn-outline-dark btn-xs mt-3" onClick={() => navigator.clipboard.writeText(MARHALAH_LETTER)}>Salin teks</button>
        </details>
      )}

      <Field label="Catatan untuk pengelola">
        <Textarea maxLength={1000} value={v.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      <label className="flex gap-3 text-sm">
        <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          Saya berwenang mewakili organisasi ini, keterangan dan dokumen di atas benar, dan saya menyetujui{" "}
          <Link href="/syarat" target="_blank" className="underline">Syarat Layanan</Link> serta{" "}
          <Link href="/privasi" target="_blank" className="underline">Kebijakan Privasi</Link>.
        </span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button type="submit" className="btn btn-primary btn-md btn-full" disabled={busy || !agreed || !v.type}>
        {busy ? "Mengirim..." : "Kirim pengajuan"}
      </button>
    </form>
  );
}
