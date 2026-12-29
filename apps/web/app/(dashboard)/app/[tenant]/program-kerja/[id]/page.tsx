import { notFound } from "next/navigation";
import { ProgramView } from "@/components/program-kerja/program-view";
import { getProgram } from "@/lib/work-program-data.server";
import { canReport, listRealizations } from "@/lib/work-realization.server";
import { budgetTotal } from "@/lib/work-program";
import { programPageAccess } from "../access";

export default async function ProgramDetailPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const { tc, scope, page } = await programPageAccess(slug);
  const p = await getProgram(tc, scope, id);
  if (!p) notFound();
  const done = await listRealizations(tc, p.id);

  return (
    <ProgramView
      slug={slug} page={await page()}
      program={{
        id: p.id, title: p.title, program: p.program, year: p.year, termId: p.termId, termName: p.term.name,
        divisionName: p.divisionName, priority: p.priority, status: p.status, background: p.background,
        objective: p.objective, audience: p.audience, target: p.target, steps: p.steps, startMonth: p.startMonth,
        endMonth: p.endMonth, timeNote: p.timeNote, frequency: p.frequency, location: p.location, picName: p.picName,
        picText: p.picText, budget: p.budget, risks: p.risks, notes: p.notes, editable: p.editable,
        canDecide: p.canDecide, canReopen: p.canReopen,
        deletable: !p.everApproved, canAddReport: p.status === "approved" && canReport(scope, p),
        realizations: done.map((a) => ({
          id: a.id, title: a.title, participants: a.participants, outcome: a.outcome, spent: budgetTotal(a.budgetActual), verified: !!a.verifiedAt,
          date: new Date(`${a.startDate}T00:00:00Z`).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "UTC" }),
        })),
        logs: p.logs.map((l) => ({
          id: l.id, action: l.action, note: l.note, actorName: l.actorName,
          at: l.createdAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }),
        })),
      }}
    />
  );
}
