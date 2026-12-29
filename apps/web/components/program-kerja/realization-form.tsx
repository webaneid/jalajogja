"use client";

// Formulir laporan pelaksanaan. Isinya sekaligus menjadi kegiatan di Laporan Tahunan.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, ImagePlus, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { RichField } from "@/components/reports/rich-field";
import type { PageSettings } from "@/lib/page-settings";
import { detailFields, MAX_PHOTOS } from "@/lib/activities";
import { BUDGET_SOURCES, rupiah } from "@/lib/work-program";
import { MAX_ATTACHMENTS, MAX_POSTS, OUTCOME_LABEL, type RealizationInput } from "@/lib/work-realization";
import {
  deleteRealizationAction, removeAttachmentAction, saveRealizationAction, verifyRealizationAction,
} from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";

type Photo = { id: string; url: string };
type FileRow = { id: string; name: string; size: number };

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium">{label}{required && <span className="text-destructive"> *</span>}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 md:p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export function RealizationForm({ slug, page, program, activityId, editable, canDelete, canVerify, verified, initial, initialPhotos, files, posts }: {
  slug: string; page: PageSettings;
  program: { id: string; title: string; program: number; audience: string; location: string | null; budget: number };
  activityId: string | null; editable: boolean; canDelete: boolean; canVerify: boolean; verified: string | null;
  initial: RealizationInput; initialPhotos: Photo[]; files: FileRow[];
  posts: { id: string; title: string; slug: string }[];
}) {
  const router = useRouter();
  const [data, setData] = useState<RealizationInput>(initial);
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [asking, setAsking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const back = `/app/${slug}/program-kerja/${program.id}`;
  const extra = detailFields("kegiatan", program.program);
  const api = `/api/work-programs/${program.id}`;

  const set = <K extends keyof RealizationInput>(k: K, v: RealizationInput[K]) => setData((d) => ({ ...d, [k]: v }));

  async function upload(url: string, file: File) {
    const body = new FormData();
    body.set("file", file);
    const res = await fetch(url, { method: "POST", body });
    const json = await res.json().catch(() => ({ error: "Gagal mengunggah." }));
    if (!res.ok) { toast.error(json.error ?? "Gagal mengunggah."); return null; }
    return json as { id: string; url: string };
  }

  async function addPhotos(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    for (const file of Array.from(list).slice(0, MAX_PHOTOS - photos.length)) {
      const res = await upload(`${api}/photos?slug=${slug}`, file);
      if (res) setPhotos((all) => (all.length < MAX_PHOTOS ? [...all, res] : all));
    }
    setUploading(false);
  }

  async function addFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    if (await upload(`${api}/attachments?slug=${slug}&activity=${activityId}`, file)) {
      toast.success("Berkas diunggah");
      router.refresh();
    }
    setUploading(false);
  }

  function run(action: () => Promise<{ success: boolean; error?: string }>, done: string, then?: () => void) {
    start(async () => {
      const res = await action();
      if (!res.success) { toast.error(res.error ?? "Gagal."); return; }
      toast.success(done);
      then?.();
      router.refresh();
    });
  }

  function save() {
    start(async () => {
      const res = await saveRealizationAction(slug, program.id, activityId, { ...data, photoIds: photos.map((p) => p.id) });
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Tersimpan");
      // Laporan baru: tetap di sini supaya berkas bisa diunggah
      if (!activityId) router.replace(`${back}/pelaksanaan/${res.id}`);
      else router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <div>
        <Link href={back} className="text-sm text-muted-foreground hover:underline">← {program.title}</Link>
        <h1 className="mt-1 text-2xl font-bold">{activityId ? "Laporan Pelaksanaan" : "Tambah Laporan Pelaksanaan"}</h1>
        {verified && <p className="text-sm text-emerald-700">Diverifikasi {verified}</p>}
      </div>

      <fieldset disabled={!editable || pending} className="min-w-0 space-y-4">
        <Card title="Ringkasan untuk Laporan Tahunan" note="Wajib diisi. Masuk ke Laporan Tahunan sesuai tanggalnya.">
          <Field label="Nama kegiatan" required>
            <Input value={data.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tanggal" required>
              <Input type="date" value={data.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </Field>
            <Field label="Sampai tanggal" hint="Kosongkan bila satu hari.">
              <Input type="date" value={data.endDate} min={data.startDate} onChange={(e) => set("endDate", e.target.value)} />
            </Field>
            <Field label="Tempat">
              <Input value={data.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
            </Field>
            <Field label={program.program === 3 ? "Jumlah penerima" : "Jumlah hadir"} required>
              <Input value={data.participants} inputMode="numeric" onChange={(e) => set("participants", e.target.value.replace(/\D/g, ""))} />
            </Field>
          </div>
          <Field label={program.program === 3 || program.program === 4 ? "Penerima" : "Sasaran / peserta"}
            hint={program.program === 3 ? "Tulis kelompoknya, jangan nama orang yang dibantu." : undefined}>
            <Input value={data.audience} maxLength={300} onChange={(e) => set("audience", e.target.value)} />
          </Field>
          {extra.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint}>
              {f.options ? (
                <Combobox value={data.detail[f.key] ?? ""} disabled={!editable}
                  onValueChange={(v) => set("detail", { ...data.detail, [f.key]: v })}
                  options={f.options.map((o) => ({ value: o, label: o }))} />
              ) : (
                <Input value={data.detail[f.key] ?? ""} inputMode={f.money ? "numeric" : undefined}
                  onChange={(e) => set("detail", { ...data.detail, [f.key]: f.money ? e.target.value.replace(/\D/g, "") : e.target.value })} />
              )}
            </Field>
          ))}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Capaian<span className="text-destructive"> *</span></span>
            <RichField label="Capaian" page={page} editable={editable} value={initial.result} onChange={(v) => set("result", v)} />
          </div>
        </Card>

        <Card title="Evaluasi">
          <Field label="Kesesuaian dengan target" required>
            <Combobox value={data.outcome} disabled={!editable} onValueChange={(v) => set("outcome", v)} placeholder="Pilih..."
              options={Object.entries(OUTCOME_LABEL).map(([value, label]) => ({ value, label }))} />
          </Field>
          <Field label="Kendala dan tindak lanjut">
            <Textarea rows={3} maxLength={3000} value={data.obstacles} onChange={(e) => set("obstacles", e.target.value)} />
          </Field>
        </Card>

        <Card title="Realisasi Anggaran" note={`Rencana untuk program ini: ${rupiah(program.budget)}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            {BUDGET_SOURCES.map((s) => (
              <Field key={s.key} label={s.label}>
                <Input inputMode="numeric" value={data.budgetActual[s.key] ?? ""} placeholder="0"
                  onChange={(e) => set("budgetActual", { ...data.budgetActual, [s.key]: e.target.value.replace(/\D/g, "") })} />
              </Field>
            ))}
          </div>
        </Card>

        <Card title="Dokumentasi">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Cerita singkat</span>
            <RichField label="Cerita singkat" page={page} editable={editable} value={initial.story} onChange={(v) => set("story", v)} />
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium">Foto ({photos.length}/{MAX_PHOTOS})</span>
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
                <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-muted-foreground/40 text-xs text-muted-foreground hover:bg-accent">
                  <ImagePlus className="size-5" /> {uploading ? "Mengunggah..." : "Tambah foto"}
                  <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading}
                    onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Berita di website ({data.postIds.length}/{MAX_POSTS})</span>
            {data.postIds.map((id) => {
              const post = posts.find((p) => p.id === id);
              if (!post) return null;
              return (
                <div key={id} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                  <a href={`/${slug}/post/${post.slug}`} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate underline">{post.title}</a>
                  {editable && (
                    <button type="button" aria-label="Lepas berita" onClick={() => set("postIds", data.postIds.filter((x) => x !== id))}>
                      <X className="size-4 text-muted-foreground" />
                    </button>
                  )}
                </div>
              );
            })}
            {editable && data.postIds.length < MAX_POSTS && (
              <Combobox value="" placeholder="Pilih berita yang sudah terbit..."
                onValueChange={(v) => v && set("postIds", [...data.postIds, v])}
                options={posts.filter((p) => !data.postIds.includes(p.id)).map((p) => ({ value: p.id, label: p.title }))} />
            )}
          </div>
        </Card>
      </fieldset>

      <Card title="Berkas Laporan Lengkap" note="PDF atau DOCX, maksimal 9 MB. Hanya bisa diunduh yang boleh melihat program ini.">
        {!activityId ? <p className="text-sm text-muted-foreground">Simpan laporan dulu, lalu unggah berkasnya.</p> : (
          <div className="space-y-2">
            {files.map((f) => (
              <div key={f.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                <a href={`${api}/attachments?slug=${slug}&activity=${activityId}&f=${f.id}`} className="flex min-w-0 flex-1 items-center gap-2 underline">
                  <Download className="size-4 shrink-0" /><span className="truncate">{f.name}</span>
                </a>
                <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                {editable && (
                  <button type="button" aria-label="Hapus berkas" disabled={pending}
                    onClick={() => run(() => removeAttachmentAction(slug, program.id, activityId, f.id), "Berkas dihapus")}>
                    <X className="size-4 text-muted-foreground" />
                  </button>
                )}
              </div>
            ))}
            {editable && files.length < MAX_ATTACHMENTS && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">
                <Upload className="size-4" /> {uploading ? "Mengunggah..." : "Unggah berkas"}
                <input type="file" accept=".pdf,.docx" className="sr-only" disabled={uploading}
                  onChange={(e) => { void addFile(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
            {!editable && !files.length && <p className="text-sm text-muted-foreground">Tidak ada berkas.</p>}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {editable && <Button onClick={save} disabled={pending || uploading}>{pending ? "Menyimpan..." : "Simpan"}</Button>}
        {activityId && canVerify && (
          <Button variant="outline" disabled={pending}
            onClick={() => run(() => verifyRealizationAction(slug, program.id, activityId, !verified), verified ? "Verifikasi dicabut" : "Diverifikasi")}>
            {verified ? "Cabut verifikasi" : "Verifikasi"}
          </Button>
        )}
        {activityId && canDelete && (asking ? (
          <span className="ml-auto flex items-center gap-2 text-sm">
            Hapus permanen?
            <button type="button" disabled={pending} className="font-semibold text-destructive hover:underline"
              onClick={() => run(() => deleteRealizationAction(slug, program.id, activityId), "Dihapus", () => router.push(back))}>Ya, hapus</button>
            <button type="button" onClick={() => setAsking(false)} className="hover:underline">Batal</button>
          </span>
        ) : <button type="button" onClick={() => setAsking(true)} className="ml-auto text-sm text-destructive hover:underline">Hapus</button>)}
      </div>
    </div>
  );
}
