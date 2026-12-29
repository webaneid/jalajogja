"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RichField } from "@/components/reports/rich-field";
import { StatusBadge } from "@/components/program-kerja/status-badge";
import type { PageSettings } from "@/lib/page-settings";
import { PROGRAMS } from "@/lib/activities";
import {
  BUDGET_SOURCES, budgetTotal, PRIORITY_LABEL, rupiah, scheduleLabel, STATUS_LABEL,
} from "@/lib/work-program";
import { deleteWorkProgramAction } from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";

export type ProgramDetail = {
  id: string; title: string; program: number; year: number | null; termId: string; termName: string; divisionName: string;
  priority: keyof typeof PRIORITY_LABEL; status: keyof typeof STATUS_LABEL; background: string | null; objective: string;
  audience: string; target: string; steps: string | null; startMonth: string; endMonth: string; timeNote: string | null;
  frequency: number; location: string | null; picName: string | null; picText: string | null;
  budget: Record<string, number>; risks: string | null; notes: string | null; editable: boolean;
};

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 md:p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Items({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[12rem_1fr]">
      {items.map(([label, value]) => (
        <div key={label} className="sm:contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 whitespace-pre-line break-words">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgramView({ slug, program: p, page }: { slug: string; program: ProgramDetail; page: PageSettings }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const list = `/app/${slug}/program-kerja?periode=${p.termId}`;
  const pokok = PROGRAMS.find((x) => x.id === p.program);
  const rich = (value: string, label: string) => <RichField label={label} page={page} value={value} editable={false} plain onChange={() => {}} />;

  function remove() {
    start(async () => {
      const res = await deleteWorkProgramAction(slug, p.id);
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Dihapus");
      router.push(list);
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <div>
        <Link href={list} className="text-sm text-muted-foreground hover:underline">← Program Kerja</Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-bold break-words">{p.title}</h1>
            <p className="text-sm text-muted-foreground">{p.divisionName} · {p.year ? `Tahunan ${p.year}` : "Satu periode"} · {p.termName}</p>
            <StatusBadge status={p.status} />
          </div>
          {p.editable && (
            <div className="flex flex-wrap gap-2">
              <Button asChild><Link href={`/app/${slug}/program-kerja/${p.id}/ubah`}>Ubah</Link></Button>
              {asking ? (
                <>
                  <Button variant="destructive" disabled={pending} onClick={remove}>Ya, hapus</Button>
                  <Button variant="outline" onClick={() => setAsking(false)}>Batal</Button>
                </>
              ) : <Button variant="outline" onClick={() => setAsking(true)}>Hapus</Button>}
            </div>
          )}
        </div>
      </div>

      <Card title="Dasar dan Ukuran">
        <Items items={[
          ["Program Pokok", pokok ? `${pokok.roman}. ${pokok.name}` : "-"],
          ["Prioritas", PRIORITY_LABEL[p.priority]],
          ["Latar belakang", p.background ? rich(p.background, "Latar belakang") : "-"],
          ["Tujuan", p.objective],
          ["Sasaran / peserta", p.audience],
          ["Target terukur", p.target],
        ]} />
      </Card>

      <Card title="Pelaksanaan">
        <Items items={[
          ["Bentuk kegiatan / tahapan", p.steps ? rich(p.steps, "Bentuk kegiatan dan tahapan") : "-"],
          ["Waktu", `${scheduleLabel(p.startMonth, p.endMonth)}${p.timeNote ? `\n${p.timeNote}` : ""}`],
          ["Frekuensi", `${p.frequency} kali`],
          ["Tempat", p.location],
          ["Penanggung jawab", [p.picName, p.picText].filter(Boolean).join(" · ")],
        ]} />
      </Card>

      <Card title="Rencana Anggaran">
        <Items items={[
          ...BUDGET_SOURCES.filter((s) => p.budget[s.key]).map((s) => [s.label, rupiah(p.budget[s.key]!)] as [string, string]),
          ["Total", rupiah(budgetTotal(p.budget))],
        ]} />
      </Card>

      <Card title="Catatan">
        <Items items={[["Kebutuhan dan risiko", p.risks], ["Keterangan", p.notes]]} />
      </Card>
    </div>
  );
}
