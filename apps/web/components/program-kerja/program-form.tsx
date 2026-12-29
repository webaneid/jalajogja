"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { RichField } from "@/components/reports/rich-field";
import type { PageSettings } from "@/lib/page-settings";
import { PROGRAMS } from "@/lib/activities";
import {
  BUDGET_SOURCES, budgetTotal, monthChoices, monthLabel, PRIORITY_LABEL, rupiah, termYears,
  type TermRange, type WorkProgramInput,
} from "@/lib/work-program";
import { saveWorkProgramAction } from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";

export type DivisionOption = { id: string | null; name: string; officers: { id: string; label: string }[] };
const PH = "ph";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 md:p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

// div, bukan label: editor dan Combobox tidak boleh berada di dalam <label>
function Field({ label, required, hint, wide, children }: {
  label: string; required?: boolean; hint?: string; wide?: boolean; children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${wide ? "md:col-span-2" : ""}`}>
      <span className="text-sm font-medium">{label}{required && <span className="text-destructive"> *</span>}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function ProgramForm({ slug, id, term, divisions, page, initial }: {
  slug: string; id: string | null; term: TermRange & { name: string };
  divisions: DivisionOption[]; page: PageSettings; initial: WorkProgramInput;
}) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof WorkProgramInput>(k: K, v: WorkProgramInput[K]) => setData((d) => ({ ...d, [k]: v }));
  const back = id ? `/app/${slug}/program-kerja/${id}` : `/app/${slug}/program-kerja?periode=${data.termId}`;

  const officers = divisions.find((d) => (d.id ?? "") === data.divisionId)?.officers ?? [];
  const months = monthChoices(term, data.year).map((m) => ({ value: m, label: monthLabel(m) }));
  const pokok = PROGRAMS.find((p) => p.id === data.program);
  const total = budgetTotal(Object.fromEntries(Object.entries(data.budget).map(([k, v]) => [k, Number(v) || 0])));

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await saveWorkProgramAction(slug, id, data);
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Tersimpan");
      router.push(`/app/${slug}/program-kerja/${res.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={save} className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <div>
        <Link href={back} className="text-sm text-muted-foreground hover:underline">← Kembali</Link>
        <h1 className="mt-1 text-2xl font-bold">{id ? "Ubah" : "Tambah"} Program Kerja</h1>
        <p className="text-sm text-muted-foreground">{term.name}</p>
      </div>

      <Section title="Identitas">
        <Field label="Nama program" required wide>
          <Input value={data.title} maxLength={200} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <Field label="Divisi" required>
          <Combobox
            value={data.divisionId || PH}
            onValueChange={(v) => setData((d) => ({ ...d, divisionId: v === PH ? "" : v, picOfficerId: "" }))}
            options={divisions.map((d) => ({ value: d.id ?? PH, label: d.name }))}
          />
        </Field>
        <Field label="Program Pokok (Renstra)" required hint={pokok?.hint}>
          <Combobox
            value={data.program ? String(data.program) : ""}
            onValueChange={(v) => set("program", v ? Number(v) : null)}
            options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))}
            placeholder="Pilih program..."
          />
        </Field>
        <Field label="Cakupan" required>
          <Combobox
            value={data.year ? String(data.year) : "periode"}
            onValueChange={(v) => setData((d) => ({ ...d, year: v && v !== "periode" ? Number(v) : null, startMonth: "", endMonth: "" }))}
            options={[{ value: "periode", label: "Satu periode" }, ...termYears(term).map((y) => ({ value: String(y), label: `Tahunan ${y}` }))]}
          />
        </Field>
        <Field label="Prioritas">
          <Combobox
            value={data.priority}
            onValueChange={(v) => set("priority", v || "sedang")}
            options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))}
          />
        </Field>
      </Section>

      <Section title="Dasar dan Ukuran">
        <Field label="Latar belakang" wide>
          <RichField label="Latar belakang" page={page} value={data.background} onChange={(v) => set("background", v)} />
        </Field>
        <Field label="Tujuan" required wide>
          <Textarea rows={3} maxLength={2000} value={data.objective} onChange={(e) => set("objective", e.target.value)} />
        </Field>
        <Field label="Sasaran / peserta" required wide>
          <Input value={data.audience} maxLength={500} onChange={(e) => set("audience", e.target.value)} />
        </Field>
        <Field label="Target terukur (indikator keberhasilan)" required wide hint="Harus bisa dicek, mis. “hadir minimal 50 anggota”.">
          <Textarea rows={2} maxLength={2000} value={data.target} onChange={(e) => set("target", e.target.value)} />
        </Field>
      </Section>

      <Section title="Pelaksanaan">
        <Field label="Bentuk kegiatan / tahapan" wide>
          <RichField label="Bentuk kegiatan dan tahapan" page={page} value={data.steps} onChange={(v) => set("steps", v)} />
        </Field>
        <Field label="Bulan mulai" required>
          <Combobox value={data.startMonth} options={months} placeholder="Pilih bulan..."
            onValueChange={(v) => setData((d) => ({ ...d, startMonth: v, endMonth: d.endMonth && d.endMonth >= v ? d.endMonth : v }))} />
        </Field>
        <Field label="Bulan selesai" required>
          <Combobox value={data.endMonth} options={months.filter((m) => m.value >= data.startMonth)} placeholder="Pilih bulan..."
            onValueChange={(v) => set("endMonth", v)} />
        </Field>
        <Field label="Berapa kali dilaksanakan" required hint="1 = sekali; pengajian bulanan setahun = 12.">
          <Input inputMode="numeric" value={data.frequency} onChange={(e) => set("frequency", e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
        <Field label="Keterangan waktu" hint="Mis. “pekan kedua tiap bulan”.">
          <Input value={data.timeNote} maxLength={200} onChange={(e) => set("timeNote", e.target.value)} />
        </Field>
        <Field label="Tempat" wide>
          <Input value={data.location} maxLength={200} onChange={(e) => set("location", e.target.value)} />
        </Field>
        <Field label="Penanggung jawab (pengurus)" hint="Pilih pengurus, atau tulis nama di sebelahnya.">
          <Combobox clearable value={data.picOfficerId} onValueChange={(v) => set("picOfficerId", v)} placeholder="Pilih pengurus..."
            options={officers.map((o) => ({ value: o.id, label: o.label }))} emptyText="Belum ada pengurus di divisi ini." />
        </Field>
        <Field label="Penanggung jawab (lainnya)">
          <Input value={data.picText} maxLength={200} placeholder="Mis. Panitia Pelaksana" onChange={(e) => set("picText", e.target.value)} />
        </Field>
      </Section>

      <Section title="Rencana Anggaran">
        {BUDGET_SOURCES.map((s) => (
          <Field key={s.key} label={`${s.label} (Rp)`}>
            <Input
              inputMode="numeric"
              value={data.budget[s.key] ? Number(data.budget[s.key]).toLocaleString("id-ID") : ""}
              onChange={(e) => set("budget", { ...data.budget, [s.key]: e.target.value.replace(/\D/g, "").slice(0, 13) })}
            />
          </Field>
        ))}
        <p className="text-sm md:col-span-2">Total: <span className="font-semibold">{rupiah(total)}</span></p>
      </Section>

      <Section title="Catatan">
        <Field label="Kebutuhan dan risiko" wide>
          <Textarea rows={2} maxLength={2000} value={data.risks} onChange={(e) => set("risks", e.target.value)} />
        </Field>
        <Field label="Keterangan" wide>
          <Textarea rows={2} maxLength={2000} value={data.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-border bg-background p-4 md:-mx-6 md:px-6">
        <Button type="button" variant="outline" asChild><Link href={back}>Batal</Link></Button>
        <Button type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>
      </div>
    </form>
  );
}
