"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichField } from "@/components/reports/rich-field";
import type { PageSettings } from "@/lib/page-settings";
import { Combobox } from "@/components/ui/combobox";
import { MediaPicker } from "@/components/media/media-picker";
import { PeoplePicker } from "@/components/minutes/people-picker";
import { MAX_PHOTOS, MEETING_TYPES } from "@/lib/activities";
import { EMPTY_AGENDA, type MinutesInput } from "@/lib/minutes";
import type { MinutesAgenda, MinutesTask } from "@jalajogja/db";
import { deleteMinutesAction, saveMinutesAction } from "@/app/(dashboard)/app/[tenant]/notulensi/actions";

type Photo = { id: string; url: string };

const EMPTY: MinutesInput = {
  title: "", meetingType: "Rapat Pengurus", meetingDate: "", startTime: "", endTime: "", location: "", audience: "",
  leaderOfficerId: "", attendees: [], agendas: [EMPTY_AGENDA], nextMeeting: "", story: "", photoIds: [], docUrl: "",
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

export function MinutesForm({ slug, page, id, editable, deletable, leaders, notulisName, initial, initialPhotos }: {
  slug: string; page: PageSettings; id: string | null; editable: boolean; deletable: boolean;
  leaders: { value: string; label: string }[];
  /** null = notulen baru; notulisnya akun yang menyimpan */
  notulisName: string | null;
  initial?: MinutesInput; initialPhotos: Photo[];
}) {
  const router = useRouter();
  const [data, setData] = useState<MinutesInput>(initial ?? EMPTY);
  // Editor hanya membaca nilai awal sekali: kunci tetap supaya isi tidak tertukar saat agenda dihapus
  const [keys, setKeys] = useState(() => (initial ?? EMPTY).agendas.map((_, i) => i));
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const list = `/app/${slug}/notulensi`;

  const set = <K extends keyof MinutesInput>(k: K, v: MinutesInput[K]) => setData((d) => ({ ...d, [k]: v }));
  const setAgenda = (i: number, patch: Partial<MinutesAgenda>) =>
    setData((d) => ({ ...d, agendas: d.agendas.map((a, n) => (n === i ? { ...a, ...patch } : a)) }));
  const setTask = (i: number, j: number, patch: Partial<MinutesTask>) =>
    setAgenda(i, { tasks: data.agendas[i]!.tasks.map((t, n) => (n === j ? { ...t, ...patch } : t)) });
  const attendeeNames = [...new Set(data.attendees.map((a) => a.name))].map((n) => ({ value: n, label: n }));

  function save() {
    start(async () => {
      const res = await saveMinutesAction(slug, id, { ...data, photoIds: photos.map((p) => p.id) });
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Tersimpan");
      if (!id) router.push(`${list}/${res.id}`);
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteMinutesAction(slug, id!);
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Dihapus");
      router.push(list);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <Link href={list} className="text-sm text-muted-foreground hover:underline">← Notulensi</Link>
        <h1 className="mt-1 text-2xl font-bold">{id ? (editable ? "Ubah" : "Detail") : "Buat"} Notulen</h1>
        {notulisName && <p className="text-sm text-muted-foreground">Notulis: {notulisName}</p>}
        {id && (
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm"><Link href={`${list}/${id}/pratinjau`}>Pratinjau &amp; PDF</Link></Button>
            {editable && <span className="text-xs text-muted-foreground">Menampilkan isi yang sudah disimpan.</span>}
          </p>
        )}
      </div>

      <fieldset disabled={!editable || pending} className="min-w-0 space-y-5">
        <Field label="Judul rapat / perihal" required>
          <Input value={data.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jenis rapat" required>
            <Combobox value={data.meetingType} onValueChange={(v) => set("meetingType", v)} disabled={!editable}
              options={MEETING_TYPES.map((m) => ({ value: m, label: m }))} />
          </Field>
          <Field label="Pimpinan rapat" required hint="Penanda tangan notulen, dipilih dari pengurus.">
            <Combobox value={data.leaderOfficerId} onValueChange={(v) => set("leaderOfficerId", v)} disabled={!editable}
              options={leaders} placeholder="Pilih pengurus..." emptyText="Belum ada pengurus aktif." />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem_8rem]">
          <Field label="Tanggal" required>
            <Input type="date" value={data.meetingDate} onChange={(e) => set("meetingDate", e.target.value)} />
          </Field>
          <Field label="Mulai">
            <Input type="time" value={data.startTime} onChange={(e) => set("startTime", e.target.value)} />
          </Field>
          <Field label="Selesai">
            <Input type="time" value={data.endTime} onChange={(e) => set("endTime", e.target.value)} />
          </Field>
        </div>
        <Field label="Tempat">
          <Input value={data.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
        </Field>

        <div className="space-y-2">
          <h2 className="font-semibold">Daftar hadir <span className="text-destructive">*</span>
            <span className="ml-2 text-sm font-normal text-muted-foreground">{data.attendees.filter((a) => a.status === "hadir").length} hadir</span>
          </h2>
          <PeoplePicker slug={slug} value={data.attendees} editable={editable} onChange={(v) => set("attendees", v)} />
        </div>
        <Field label="Peserta (ringkas)" hint="Untuk tabel rapat di Laporan Tahunan, mis. “Pengurus harian”. Kosong = jumlah yang hadir.">
          <Input value={data.audience} maxLength={300} onChange={(e) => set("audience", e.target.value)} />
        </Field>

        <div className="space-y-3">
          <h2 className="font-semibold">Agenda <span className="text-destructive">*</span></h2>
          {data.agendas.map((a, i) => (
            <div key={keys[i]} className="space-y-3 rounded-lg border border-border p-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{i + 1}.</span>
                <Input placeholder="Judul agenda" value={a.title} maxLength={200} onChange={(e) => setAgenda(i, { title: e.target.value })} />
                {editable && data.agendas.length > 1 && (
                  <button type="button" aria-label={`Hapus agenda ${i + 1}`} onClick={() => { set("agendas", data.agendas.filter((_, n) => n !== i)); setKeys((k) => k.filter((_, n) => n !== i)); }}
                    className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Pembahasan</span>
                <RichField label={`Pembahasan agenda ${i + 1}`} page={page} editable={editable} value={a.discussion}
                  onChange={(v) => setAgenda(i, { discussion: v })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Keputusan</span>
                <RichField label={`Keputusan agenda ${i + 1}`} page={page} editable={editable} value={a.decisions}
                  onChange={(v) => setAgenda(i, { decisions: v })} />
              </div>
              <div className="space-y-2">
                <span className="text-sm font-medium">Tugas</span>
                {a.tasks.map((t, j) => (
                  <div key={j} className="grid gap-2 sm:grid-cols-[1fr_12rem_10rem_auto]">
                    <Input placeholder="Apa yang dikerjakan" value={t.task} maxLength={300} onChange={(e) => setTask(i, j, { task: e.target.value })} />
                    <Combobox value={t.pic} onValueChange={(v) => setTask(i, j, { pic: v })} disabled={!editable} clearable
                      options={t.pic && !attendeeNames.some((o) => o.value === t.pic) ? [...attendeeNames, { value: t.pic, label: t.pic }] : attendeeNames}
                      placeholder="Penanggung jawab" emptyText="Isi daftar hadir dulu." />
                    <Input type="date" aria-label="Tenggat" value={t.due} onChange={(e) => setTask(i, j, { due: e.target.value })} />
                    {editable && (
                      <button type="button" aria-label="Hapus tugas" onClick={() => setAgenda(i, { tasks: a.tasks.filter((_, n) => n !== j) })}
                        className="justify-self-start rounded p-1 text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
                    )}
                  </div>
                ))}
                {editable && (
                  <button type="button" onClick={() => setAgenda(i, { tasks: [...a.tasks, { task: "", pic: "", due: "" }] })}
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><Plus className="size-4" /> Tambah tugas</button>
                )}
              </div>
            </div>
          ))}
          {editable && (
            <Button type="button" variant="outline" size="sm" onClick={() => { set("agendas", [...data.agendas, EMPTY_AGENDA]); setKeys((k) => [...k, Math.max(-1, ...k) + 1]); }}>
              <Plus className="mr-1 size-4" /> Tambah agenda
            </Button>
          )}
        </div>

        <Field label="Rapat berikutnya">
          <Input value={data.nextMeeting} maxLength={300} onChange={(e) => set("nextMeeting", e.target.value)} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Cerita singkat</span>
          <RichField label="Cerita singkat" page={page} editable={editable} value={initial?.story ?? ""} onChange={(v) => set("story", v)} />
          <span className="text-xs text-muted-foreground">Opsional. Dipakai untuk halaman foto dan cerita di Laporan Tahunan.</span>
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
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"><X className="size-3" /></button>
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
              Hapus permanen? Data rapat di Laporan Tahunan ikut terhapus.
              <button type="button" disabled={pending} onClick={remove} className="font-semibold text-destructive hover:underline">Ya, hapus</button>
              <button type="button" onClick={() => setAsking(false)} className="hover:underline">Batal</button>
            </span>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className="ml-auto text-sm text-destructive hover:underline">Hapus</button>
          ))}
        </div>
      )}

      <MediaPicker slug={slug} open={pickerOpen} onClose={() => setPickerOpen(false)} multiple accept={["image/"]}
        onSelect={(m) => setPhotos((all) =>
          all.some((x) => x.id === m.id) || all.length >= MAX_PHOTOS ? all : [...all, { id: m.id, url: m.variants?.thumbnail ?? m.url }])} />
    </div>
  );
}
