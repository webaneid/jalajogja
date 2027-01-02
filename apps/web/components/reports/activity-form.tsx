"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichField } from "@/components/reports/rich-field";
import type { PageSettings } from "@/lib/page-settings";
import { Combobox } from "@/components/ui/combobox";
import { MediaPicker } from "@/components/media/media-picker";
import { detailFields, MAX_PHOTOS, PROGRAMS, type ActivityInput } from "@/lib/activities";
import { deleteActivityAction, saveActivityAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

type Photo = { id: string; url: string };

const EMPTY: ActivityInput = {
  kind: "kegiatan", program: null, title: "", startDate: "", endDate: "", location: "", audience: "",
  participants: "", result: "", story: "", detail: {}, photoIds: [], docUrl: "",
};

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}{required && <span className="text-destructive"> *</span>}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function ActivityForm({ slug, page, report, id, editable, deletable, programId, minutesId, initial, initialPhotos }: {
  report: { id: string; year: number; periodStart: string; periodEnd: string };
  slug: string;
  /** Terisi = pelaksanaan program kerja, hanya dibaca di sini */
  programId: string | null;
  /** Terisi = rapat dari Notulensi, hanya dibaca di sini */
  minutesId?: string | null;
  page: PageSettings; id: string | null; editable: boolean; deletable: boolean;
  initial?: ActivityInput; initialPhotos: Photo[];
}) {
  const router = useRouter();
  const [data, setData] = useState<ActivityInput>(initial ?? EMPTY);
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const list = `/app/${slug}/laporan/${report.id}`;

  const set = <K extends keyof ActivityInput>(k: K, v: ActivityInput[K]) => setData((d) => ({ ...d, [k]: v }));
  const meeting = data.kind === "rapat";
  const program = PROGRAMS.find((p) => p.id === data.program);
  const extra = detailFields(data.kind, data.program);

  function save() {
    if (data.startDate && (data.startDate < report.periodStart || data.startDate > report.periodEnd)) {
      toast.error(`Tanggal di luar periode laporan ${report.year}.`);
      return;
    }
    start(async () => {
      const res = await saveActivityAction(slug, id, { ...data, photoIds: photos.map((p) => p.id) });
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Tersimpan");
      router.push(list);
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteActivityAction(slug, id!);
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Dihapus");
      router.push(list);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 md:p-6">
      <div>
        <Link href={list} className="text-sm text-muted-foreground hover:underline">← Laporan {report.year}</Link>
        <h1 className="mt-1 text-2xl font-bold">{id ? (editable ? "Ubah" : "Detail") : "Tambah"} {meeting ? "Rapat" : "Kegiatan"}</h1>
      </div>

      {programId && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Kegiatan ini laporan program kerja. Diubah lewat{" "}
          <Link href={`/app/${slug}/program-kerja/${programId}`} className="underline">Program Kerja</Link> oleh divisinya atau pimpinan.
        </p>
      )}

      {data.detail.eventId && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Kegiatan ini dari Event. Nama, program, tanggal, tempat, dan sasaran diubah lewat{" "}
          <Link href={`/app/${slug}/event/acara/${data.detail.eventId}/edit`} className="underline">Event</Link>.
          Di sini isi capaian, cerita, dan foto.
          {data.detail.expected && <span className="mt-1 block">Capaian yang diharapkan: {data.detail.expected}</span>}
        </p>
      )}

      {minutesId && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Rapat ini berasal dari Notulensi. Diubah lewat{" "}
          <Link href={`/app/${slug}/notulensi/${minutesId}`} className="underline">notulennya</Link>.
        </p>
      )}

      <fieldset disabled={!editable || pending} className="min-w-0 space-y-5">
        <div className="flex gap-2">
          {(["kegiatan", "rapat"] as const).map((k) => (
            <Button key={k} type="button" variant={data.kind === k ? "default" : "outline"} onClick={() => set("kind", k)}>
              {k === "rapat" ? "Rapat / Pertemuan" : "Kegiatan"}
            </Button>
          ))}
        </div>

        <Field label="Program Pokok" required={!meeting} hint={program?.hint}>
          <Combobox
            value={data.program ? String(data.program) : ""}
            onValueChange={(v) => set("program", v ? Number(v) : null)}
            options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))}
            placeholder={meeting ? "Tidak terkait program (opsional)" : "Pilih program..."}
            disabled={!editable}
            clearable={meeting}
          />
        </Field>

        {extra.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint}>
            {f.options ? (
              <Combobox
                value={data.detail[f.key] ?? ""}
                onValueChange={(v) => set("detail", { ...data.detail, [f.key]: v })}
                options={f.options.map((o) => ({ value: o, label: o }))}
                disabled={!editable}
              />
            ) : (
              <Input
                value={data.detail[f.key] ?? ""}
                inputMode={f.money ? "numeric" : undefined}
                onChange={(e) => set("detail", { ...data.detail, [f.key]: f.money ? e.target.value.replace(/\D/g, "") : e.target.value })}
              />
            )}
          </Field>
        ))}

        <Field label={data.program === 4 && !meeting ? "Bentuk kontribusi" : meeting ? "Agenda" : "Nama kegiatan"} required>
          <Input value={data.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal" required>
            <Input type="date" value={data.startDate} min={report.periodStart} max={report.periodEnd} onChange={(e) => set("startDate", e.target.value)} />
          </Field>
          <Field label="Sampai tanggal" hint="Kosongkan bila satu hari.">
            <Input type="date" value={data.endDate} min={data.startDate} onChange={(e) => set("endDate", e.target.value)} />
          </Field>
        </div>

        <Field label="Tempat">
          <Input value={data.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label={data.program === 3 || data.program === 4 ? "Penerima" : meeting ? "Peserta" : "Sasaran / peserta"}
            hint={data.program === 3 ? "Tulis kelompoknya, jangan nama orang yang dibantu." : undefined}>
            <Input value={data.audience} maxLength={300} onChange={(e) => set("audience", e.target.value)} />
          </Field>
          <Field label={data.program === 3 ? "Jumlah penerima" : "Jumlah orang"}>
            <Input value={data.participants} inputMode="numeric" onChange={(e) => set("participants", e.target.value.replace(/\D/g, ""))} />
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{meeting ? "Hasil / keputusan" : "Hasil / capaian"}</span>
          <RichField label="Hasil" page={page} editable={editable} value={initial?.result ?? ""} onChange={(v) => set("result", v)} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Cerita singkat</span>
          <RichField label="Cerita singkat" page={page} editable={editable} value={initial?.story ?? ""} onChange={(v) => set("story", v)} />
          <span className="text-xs text-muted-foreground">Dipakai untuk halaman foto dan cerita di laporan.</span>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium">Foto dokumentasi ({photos.length}/{MAX_PHOTOS})</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="aspect-[4/3] w-full rounded-md border border-border object-cover" />
                {editable && (
                  <button type="button" aria-label="Buang foto" onClick={() => setPhotos((all) => all.filter((x) => x.id !== p.id))}
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white">
                    <X className="size-3" />
                  </button>
                )}
              </div>
            ))}
            {editable && photos.length < MAX_PHOTOS && (
              <button type="button" onClick={() => setPickerOpen(true)}
                className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border border-dashed border-muted-foreground/40 text-xs text-muted-foreground hover:bg-accent">
                <ImagePlus className="size-5" /> Tambah foto
              </button>
            )}
          </div>
        </div>

        <Field label="Tautan dokumentasi" hint="Opsional: album Google Drive, berita, atau video.">
          <Input value={data.docUrl} maxLength={500} onChange={(e) => set("docUrl", e.target.value)} />
        </Field>
      </fieldset>

      {editable && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="button" onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>
          {id && deletable && (asking ? (
            <span className="flex items-center gap-2 text-sm">
              Hapus permanen?
              <button type="button" disabled={pending} onClick={remove} className="font-semibold text-destructive hover:underline">Ya, hapus</button>
              <button type="button" onClick={() => setAsking(false)} className="hover:underline">Batal</button>
            </span>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className="ml-auto text-sm text-destructive hover:underline">Hapus</button>
          ))}
        </div>
      )}

      <MediaPicker
        slug={slug}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        multiple
        accept={["image/"]}
        onSelect={(m) => setPhotos((all) =>
          all.some((x) => x.id === m.id) || all.length >= MAX_PHOTOS ? all : [...all, { id: m.id, url: m.variants?.thumbnail ?? m.url }])}
      />
    </div>
  );
}
