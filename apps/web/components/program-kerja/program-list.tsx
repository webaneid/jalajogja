"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import { StatusBadge } from "@/components/program-kerja/status-badge";
import { PROGRAMS } from "@/lib/activities";
import { budgetTotal, BUDGET_SOURCES, PH_LABEL, rupiah, scheduleLabel, STATUS_LABEL } from "@/lib/work-program";

export type ProgramRow = {
  id: string; title: string; program: number; divisionName: string; year: number | null; objective: string; target: string;
  audience: string; startMonth: string; endMonth: string; timeNote: string | null; frequency: number; location: string | null;
  picName: string | null; picText: string | null; budget: Record<string, number>; status: keyof typeof STATUS_LABEL;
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
  const base = `/app/${slug}/program-kerja`;

  const divisions = [...new Set(rows.map((r) => r.divisionName))].sort();
  const years = [...new Set(rows.flatMap((r) => (r.year ? [r.year] : [])))].sort();
  // Program satu periode tetap tampil di setiap tahun
  const shown = rows.filter((r) => (!division || r.divisionName === division)
    && (!pokok || String(r.program) === pokok) && (!year || r.year === null || String(r.year) === year));
  const total = shown.reduce((sum, r) => sum + budgetTotal(r.budget), 0);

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
  ];

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Program Kerja</h1>
          <p className="text-sm text-muted-foreground">Disusun per divisi, mengacu lima Program Pokok Renstra.</p>
        </div>
        {canAdd && (
          <Button asChild>
            <Link href={`${base}/baru?periode=${termId}`}><Plus className="mr-1 h-4 w-4" />Tambah Program</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {terms.length > 1 && (
          <Combobox options={terms} value={termId} onValueChange={(v) => { setDivision(""); setYear(""); router.push(`${base}?periode=${v}`); }} placeholder="Periode" />
        )}
        <Combobox clearable value={division} onValueChange={setDivision} placeholder="Semua divisi"
          options={divisions.map((d) => ({ value: d, label: d }))} />
        <Combobox clearable value={pokok} onValueChange={setPokok} placeholder="Semua Program Pokok"
          options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))} />
        <Combobox clearable value={year} onValueChange={setYear} placeholder="Semua tahun"
          options={years.map((y) => ({ value: String(y), label: String(y) }))} />
      </div>

      <p className="text-sm text-muted-foreground">{shown.length} program · rencana anggaran {rupiah(total)}</p>
      <ResponsiveTable columns={columns} rows={shown} rowKey={(r) => r.id} href={(r) => `${base}/${r.id}`} empty="Belum ada program kerja." />
    </div>
  );
}
