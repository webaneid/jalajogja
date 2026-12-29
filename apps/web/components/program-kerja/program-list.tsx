"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import { moveWorkProgramsAction } from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";
import { StatusBadge } from "@/components/program-kerja/status-badge";
import { PROGRAMS } from "@/lib/activities";
import { matchProgram } from "@/lib/work-program-filter";
import { budgetTotal, BUDGET_SOURCES, PH_LABEL, rupiah, scheduleLabel, STATUS_LABEL } from "@/lib/work-program";

export type ProgramRow = {
  id: string; title: string; program: number; divisionName: string; year: number | null; objective: string; target: string;
  audience: string; startMonth: string; endMonth: string; timeNote: string | null; frequency: number; location: string | null;
  picName: string | null; picText: string | null; budget: Record<string, number>; status: keyof typeof STATUS_LABEL; done: number; canSubmit: boolean; canDecide: boolean;
};

const clamp = (v: string) => <span className="line-clamp-3 whitespace-pre-line">{v}</span>;
const roman = (id: number) => PROGRAMS.find((p) => p.id === id)?.roman ?? "";

export function ProgramList({ slug, terms, termId, rows, canAdd }: {
  slug: string;
  terms: { value: string; label: string }[];
  termId: string;
  rows: ProgramRow[];
  canAdd: boolean;
}) {
  const router = useRouter();
  const [division, setDivision] = useState("");
  const [pokok, setPokok] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [asking, setAsking] = useState<"submit" | "approve" | null>(null);
  const [pending, start] = useTransition();
  const base = `/app/${slug}/program-kerja`;

  const divisions = [...new Set(rows.map((r) => r.divisionName))].sort();
  const years = [...new Set(rows.flatMap((r) => [r.startMonth.slice(0, 4), r.endMonth.slice(0, 4)]))].sort();
  // Tahun: program yang jadwalnya menyentuh tahun itu
  const shown = rows.filter((r) => matchProgram(r, { division, pokok, status, year }));
  const total = shown.reduce((sum, r) => sum + budgetTotal(r.budget), 0);

  // Aksi masal hanya atas yang sedang tampil
  const drafts = shown.filter((r) => r.canSubmit);
  const waiting = shown.filter((r) => r.canDecide);

  function move(action: "submit" | "approve") {
    const ids = (action === "submit" ? drafts : waiting).slice(0, 200).map((r) => r.id);
    setAsking(null);
    start(async () => {
      const res = await moveWorkProgramsAction(slug, ids, action);
      if (!res.success) { toast.error(res.error); return; }
      toast.success(`${res.count} program ${action === "submit" ? "diajukan" : "disahkan"}`);
      router.refresh();
    });
  }

  const columns: Column<ProgramRow>[] = [
    { key: "no", header: "No", card: "hidden", cell: (_, i) => i + 1, className: "w-10" },
    { key: "title", header: "Program Kerja", card: "title", className: "min-w-44", cell: (r) => (
      <div className="space-y-1">
        <p className="font-medium">{r.title}</p>
        <p className="text-xs text-muted-foreground">Program {roman(r.program)} · {r.divisionName || PH_LABEL}</p>
        <StatusBadge status={r.status} />
      </div>
    ) },
    { key: "objective", header: "Tujuan", cell: (r) => clamp(r.objective) },
    { key: "target", header: "Target", cell: (r) => clamp(r.target) },
    { key: "time", header: "Waktu", group: "Pelaksanaan", cell: (r) => (
      <>
        {scheduleLabel(r.startMonth, r.endMonth)}
        {r.frequency > 1 && <span className="block text-xs text-muted-foreground">{r.frequency} kali</span>}
        {r.timeNote && <span className="block text-xs text-muted-foreground">{r.timeNote}</span>}
      </>
    ) },
    { key: "location", header: "Tempat", group: "Pelaksanaan", cell: (r) => r.location ?? "-" },
    { key: "audience", header: "Peserta", cell: (r) => clamp(r.audience) },
    { key: "pic", header: "Penanggung Jawab", cell: (r) => [r.picName, r.picText].filter(Boolean).join(" · ") || "-" },
    { key: "budget", header: "Anggaran", className: "whitespace-nowrap", cell: (r) => budgetTotal(r.budget) ? (
      <>
        <span className="font-medium">{rupiah(budgetTotal(r.budget))}</span>
        {BUDGET_SOURCES.filter((s) => r.budget[s.key]).map((s) => (
          <span key={s.key} className="block text-xs text-muted-foreground">{s.label}: {rupiah(r.budget[s.key]!)}</span>
        ))}
      </>
    ) : "-" },
    { key: "done", header: "Terlaksana", cell: (r) => (r.done || r.status === "approved" ? `${r.done} dari ${r.frequency}` : "-") },
  ];

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Program Kerja</h1>
          <p className="text-sm text-muted-foreground">Disusun per divisi, mengacu lima Program Pokok Renstra.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`${base}/evaluasi?periode=${termId}`}><ClipboardCheck className="mr-1 h-4 w-4" />Evaluasi</Link>
          </Button>
          <Button variant="outline" asChild>
            <a href={`/api/work-programs/pdf?${new URLSearchParams({ slug, periode: termId, jenis: "matriks", divisi: division, pokok, status, tahun: year })}`}
              target="_blank" rel="noopener"><Printer className="mr-1 h-4 w-4" />Cetak PDF</a>
          </Button>
          {canAdd && (
            <Button asChild>
              <Link href={`${base}/baru?periode=${termId}`}><Plus className="mr-1 h-4 w-4" />Tambah Program</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {terms.length > 1 && (
          <Combobox options={terms} value={termId} onValueChange={(v) => { setDivision(""); setYear(""); router.push(`${base}?periode=${v}`); }} placeholder="Periode" />
        )}
        <Combobox clearable value={division} onValueChange={setDivision} placeholder="Semua divisi"
          options={divisions.map((d) => ({ value: d, label: d }))} />
        <Combobox clearable value={pokok} onValueChange={setPokok} placeholder="Semua Program Pokok"
          options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))} />
        <Combobox clearable value={year} onValueChange={setYear} placeholder="Semua tahun"
          options={years.map((y) => ({ value: y, label: y }))} />
        <Combobox clearable value={status} onValueChange={setStatus} placeholder="Semua status"
          options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{shown.length} program · rencana anggaran {rupiah(total)}</p>
        <div className="flex flex-wrap items-center gap-2">
          {asking ? (
            <>
              <span className="text-sm">{asking === "submit" ? `Ajukan ${drafts.length} draf yang tampil?` : `Sahkan ${waiting.length} program yang tampil?`}</span>
              <Button size="sm" disabled={pending} onClick={() => move(asking)}>Ya</Button>
              <Button size="sm" variant="outline" onClick={() => setAsking(null)}>Batal</Button>
            </>
          ) : (
            <>
              {drafts.length > 0 && <Button size="sm" variant="outline" disabled={pending} onClick={() => setAsking("submit")}>Ajukan semua draf ({drafts.length})</Button>}
              {waiting.length > 0 && <Button size="sm" disabled={pending} onClick={() => setAsking("approve")}>Sahkan semua yang diajukan ({waiting.length})</Button>}
            </>
          )}
        </div>
      </div>
      <ResponsiveTable columns={columns} rows={shown} rowKey={(r) => r.id} href={(r) => `${base}/${r.id}`} empty="Belum ada program kerja." />
    </div>
  );
}
