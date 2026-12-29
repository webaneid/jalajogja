"use client";

// Bahan rapat: keadaan tiap program yang sudah disahkan, realisasi, dan catatan terakhir.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { StateBadge } from "@/components/program-kerja/state-badge";
import { matchProgram } from "@/lib/work-program-filter";
import { budgetTotal, monthLabel, rupiah, scheduleLabel, STATE_LABEL, type ProgramState } from "@/lib/work-program";

export type EvaluationRow = {
  id: string; title: string; program: number; divisionName: string; startMonth: string; endMonth: string; status: string;
  state: ProgramState | null; target: string; frequency: number; done: number; achieved: number; budget: Record<string, number>;
  spent: number; lastNote: { date: string; note: string; followUp: string | null } | null;
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-semibold ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

export function EvaluationBoard({ slug, terms, termId, rows, months }: {
  slug: string; terms: { value: string; label: string }[]; termId: string; rows: EvaluationRow[]; months: string[];
}) {
  const router = useRouter();
  const [division, setDivision] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [state, setState] = useState("");
  const base = `/app/${slug}/program-kerja`;

  const divisions = [...new Set(rows.map((r) => r.divisionName))].sort();
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const shown = rows.filter((r) => matchProgram(r, { division, year, month, state }));
  const sum = (f: (r: EvaluationRow) => number) => shown.reduce((a, r) => a + f(r), 0);
  const pdf = `/api/work-programs/pdf?${new URLSearchParams({ slug, periode: termId, divisi: division, tahun: year, bulan: month })}`;

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`${base}?periode=${termId}`} className="text-sm text-muted-foreground hover:underline">← Program Kerja</Link>
          <h1 className="text-2xl font-bold">Evaluasi Program Kerja</h1>
          <p className="text-sm text-muted-foreground">Program yang sudah disahkan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <a href={`${pdf}&jenis=evaluasi&keadaan=${state}`} target="_blank" rel="noopener"><Printer className="mr-1 h-4 w-4" />PDF Evaluasi</a>
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {terms.length > 1 && (
          <Combobox options={terms} value={termId} placeholder="Periode"
            onValueChange={(v) => { setDivision(""); setYear(""); setMonth(""); router.push(`${base}/evaluasi?periode=${v}`); }} />
        )}
        <Combobox clearable value={division} onValueChange={setDivision} placeholder="Semua divisi"
          options={divisions.map((d) => ({ value: d, label: d }))} />
        <Combobox clearable value={year} onValueChange={setYear} placeholder="Semua tahun" options={years.map((y) => ({ value: y, label: y }))} />
        <Combobox clearable value={month} onValueChange={setMonth} placeholder="Semua bulan"
          options={months.filter((m) => !year || m.startsWith(year)).map((m) => ({ value: m, label: monthLabel(m) }))} />
        <Combobox clearable value={state} onValueChange={setState} placeholder="Semua keadaan"
          options={Object.entries(STATE_LABEL).map(([value, label]) => ({ value, label }))} />
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <Stat label="Program" value={String(shown.length)} />
        <Stat label="Sudah ada pelaksanaan" value={String(shown.filter((r) => r.done > 0).length)} />
        <Stat label="Lewat jadwal" value={String(shown.filter((r) => r.state === "lewat").length)} tone={shown.some((r) => r.state === "lewat") ? "text-red-700" : undefined} />
        <Stat label="Rencana anggaran" value={rupiah(sum((r) => budgetTotal(r.budget)))} />
        <Stat label="Realisasi" value={rupiah(sum((r) => r.spent))} />
      </div>

      <ResponsiveTable
        rows={shown} rowKey={(r) => r.id} href={(r) => `${base}/${r.id}`} empty="Belum ada program yang disahkan."
        columns={[
          { key: "title", header: "Program Kerja", card: "title", className: "min-w-44", cell: (r) => (
            <div className="space-y-1">
              <p className="font-medium">{r.title}</p>
              <p className="text-xs text-muted-foreground">{r.divisionName}</p>
              {r.state && <StateBadge state={r.state} />}
            </div>
          ) },
          { key: "target", header: "Target", cell: (r) => <span className="line-clamp-3">{r.target}</span> },
          { key: "time", header: "Jadwal", cell: (r) => scheduleLabel(r.startMonth, r.endMonth) },
          { key: "done", header: "Terlaksana", cell: (r) => (
            <>{r.done} dari {r.frequency}{r.done > 0 && <span className="block text-xs text-muted-foreground">{r.achieved} mencapai target</span>}</>
          ) },
          { key: "budget", header: "Rencana", className: "whitespace-nowrap", cell: (r) => rupiah(budgetTotal(r.budget)) },
          { key: "spent", header: "Realisasi", className: "whitespace-nowrap", cell: (r) => rupiah(r.spent) },
          { key: "note", header: "Catatan rapat", cell: (r) => r.lastNote ? (
            <>
              <span className="line-clamp-2">{r.lastNote.note}</span>
              {r.lastNote.followUp && <span className="block text-xs text-muted-foreground line-clamp-2">Tindak lanjut: {r.lastNote.followUp}</span>}
            </>
          ) : "-" },
        ]}
      />
    </div>
  );
}
