"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RichField } from "@/components/reports/rich-field";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { OUTCOME_LABEL } from "@/lib/work-realization";
import { StateBadge } from "@/components/program-kerja/state-badge";
import { EvaluationNotes, LinkActivities, StateControls, type EvaluationNote } from "@/components/program-kerja/evaluation-card";
import { StatusBadge } from "@/components/program-kerja/status-badge";
import type { PageSettings } from "@/lib/page-settings";
import { PROGRAMS } from "@/lib/activities";
import {
  ACTION_LABEL, BUDGET_SOURCES, budgetTotal, PRIORITY_LABEL, rupiah, scheduleLabel, STATUS_LABEL, FLOW_ACTIONS, type ProgramState,
} from "@/lib/work-program";
import { deleteWorkProgramAction, moveWorkProgramsAction } from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";

export type ProgramDetail = {
  id: string; title: string; program: number; year: number | null; termId: string; termName: string; divisionName: string;
  priority: keyof typeof PRIORITY_LABEL; status: keyof typeof STATUS_LABEL; background: string | null; objective: string;
  audience: string; target: string; steps: string | null; startMonth: string; endMonth: string; timeNote: string | null;
  frequency: number; location: string | null; picName: string | null; picText: string | null;
  budget: Record<string, number>; risks: string | null; notes: string | null; editable: boolean;
  canDecide: boolean; canReopen: boolean; superiorName: string | null;
  deletable: boolean; canAddReport: boolean;
  events: { id: string; title: string; date: string; draft: boolean }[]; canCreateEvent: boolean; canOpenEvent: boolean;
  realizations: { id: string; title: string; date: string; participants: number | null; outcome: keyof typeof OUTCOME_LABEL | null; spent: number; verified: boolean }[];
  state: ProgramState | null;
  canEvaluate: boolean; evaluations: EvaluationNote[]; canDecideState: boolean; canLink: boolean; candidates: { value: string; label: string }[];
  logs: { id: string; action: keyof typeof ACTION_LABEL; note: string | null; actorName: string; at: string }[];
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

  const [note, setNote] = useState("");

  function move(action: keyof typeof ACTION_LABEL) {
    start(async () => {
      const res = await moveWorkProgramsAction(slug, [p.id], action, note);
      if (!res.success) { toast.error(res.error); return; }
      toast.success(ACTION_LABEL[action]);
      setNote("");
      router.refresh();
    });
  }

  // Draf yang terakhir dikembalikan: alasannya ditaruh di atas
  const lastMove = p.logs.find((l) => FLOW_ACTIONS.includes(l.action));
  const sentBack = p.status === "draft" && (lastMove?.action === "return" || lastMove?.action === "reopen") ? lastMove : null;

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
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge status={p.status} />
              {p.state && <StateBadge state={p.state} />}
            </div>
          </div>
          {p.editable && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={pending} onClick={() => move("submit")}>Ajukan</Button>
              <Button variant="outline" asChild><Link href={`/app/${slug}/program-kerja/${p.id}/ubah`}>Ubah</Link></Button>
              {!p.deletable ? null : asking ? (
                <>
                  <Button variant="destructive" disabled={pending} onClick={remove}>Ya, hapus</Button>
                  <Button variant="outline" onClick={() => setAsking(false)}>Batal</Button>
                </>
              ) : <Button variant="outline" onClick={() => setAsking(true)}>Hapus</Button>}
            </div>
          )}
        </div>
      </div>

      {sentBack && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <span className="font-medium">{ACTION_LABEL[sentBack.action]}</span> oleh {sentBack.actorName}: {sentBack.note}
        </p>
      )}

      {(p.canDecide || p.canReopen) && (
        <Card title={p.canDecide ? `Menunggu pengesahan${p.superiorName ? ` ${p.superiorName}` : ""}` : "Program sudah disahkan"}>
          <Textarea
            rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Catatan"
            placeholder={p.canDecide ? "Catatan (wajib bila dikembalikan)" : "Alasan membuka revisi (wajib)"}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {p.canDecide ? (
              <>
                <Button disabled={pending} onClick={() => move("approve")}>Sahkan</Button>
                <Button variant="outline" disabled={pending} onClick={() => move("return")}>Kembalikan</Button>
              </>
            ) : <Button variant="outline" disabled={pending} onClick={() => move("reopen")}>Buka revisi</Button>}
          </div>
        </Card>
      )}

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

      <Card title="Rencana Pelaksanaan">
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

      {(p.canCreateEvent || p.events.length > 0) && (
        <Card title="Event">
          {p.events.length > 0 && (
            <ul className="mb-3 divide-y divide-border rounded-lg border border-border text-sm">
              {p.events.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {p.canOpenEvent
                      ? <Link href={`/app/${slug}/event/acara/${ev.id}`} className="font-medium underline">{ev.title}</Link>
                      : <span className="font-medium">{ev.title}</span>}
                    <span className="text-muted-foreground"> {[ev.date, ev.draft && "belum terbit"].filter(Boolean).join(" · ")}</span>
                  </span>
                  {p.canAddReport && !ev.draft && (
                    <Link href={`/app/${slug}/program-kerja/${p.id}/pelaksanaan/baru?event=${ev.id}`} className="text-xs underline">Laporkan dari event ini</Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          {p.canCreateEvent && (
            <Button variant="outline" asChild><Link href={`/app/${slug}/event/acara/new?program=${p.id}`}>Buat Event</Link></Button>
          )}
        </Card>
      )}

      {(p.canAddReport || p.realizations.length > 0) && (
        <Card title={`Laporan Pelaksanaan (${p.realizations.length} dari ${p.frequency})`}>
          {p.canAddReport && (
            <Button className="mb-3" asChild><Link href={`/app/${slug}/program-kerja/${p.id}/pelaksanaan/baru`}>Tambah laporan</Link></Button>
          )}
          <ResponsiveTable
            rows={p.realizations} rowKey={(r) => r.id} href={(r) => `/app/${slug}/program-kerja/${p.id}/pelaksanaan/${r.id}`} empty="Belum ada laporan."
            columns={[
              { key: "title", header: "Kegiatan", card: "title", cell: (r) => <span className="font-medium">{r.title}</span> },
              { key: "date", header: "Tanggal", cell: (r) => r.date },
              { key: "participants", header: "Hadir", cell: (r) => r.participants ?? "-" },
              { key: "outcome", header: "Target", cell: (r) => (r.outcome ? OUTCOME_LABEL[r.outcome] : "-") },
              { key: "spent", header: "Anggaran", cell: (r) => rupiah(r.spent) },
              { key: "verified", header: "Verifikasi", cell: (r) => (r.verified ? "Sudah" : "Belum") },
            ]}
          />
        </Card>
      )}

      {p.canLink && (
        <LinkActivities slug={slug} programId={p.id} candidates={p.candidates}
          linked={p.realizations.map((r) => ({ id: r.id, title: r.title }))} />
      )}
      <EvaluationNotes slug={slug} programId={p.id} notes={p.evaluations} canAdd={p.canEvaluate} />
      {p.canDecideState && <StateControls slug={slug} programId={p.id} stopped={p.state === "ditunda" || p.state === "dibatalkan"} />}

      <Card title="Riwayat">
        {p.logs.length === 0 ? <p className="text-sm text-muted-foreground">Belum pernah diajukan.</p> : (
          <ul className="space-y-3 text-sm">
            {p.logs.map((l) => (
              <li key={l.id}>
                <p><span className="font-medium">{ACTION_LABEL[l.action]}</span> · {l.actorName}</p>
                <p className="text-xs text-muted-foreground">{l.at}</p>
                {l.note && <p className="mt-0.5 whitespace-pre-line break-words">{l.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
