import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { canEdit, canWrite, hasReadAccess } from "@/lib/permissions";
import { ProgramView } from "@/components/program-kerja/program-view";
import { getProgram } from "@/lib/work-program-data.server";
import { canReport, listRealizations } from "@/lib/work-realization.server";
import { budgetTotal, currentMonth, programState } from "@/lib/work-program";
import { linkableActivities, listEvaluations } from "@/lib/work-evaluation.server";
import { canManageProgram } from "@/lib/work-program-access.server";
import { programPageAccess } from "../access";

export default async function ProgramDetailPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const { access, tc, scope, page } = await programPageAccess(slug);
  const p = await getProgram(tc, scope, id);
  if (!p) notFound();
  const done = await listRealizations(tc, p.id);
  const open = p.term.status !== "closed";
  const approved = p.status === "approved";
  const canManage = open && canManageProgram(scope, p.termId, p.divisionId);
  const userId = access.tenantUser.id;
  const notes = await listEvaluations(tc, p.id);
  const candidates = await linkableActivities(tc, scope, p.id);
  const e = tc.schema.events;
  const events = await tc.db.select({ id: e.id, title: e.title, startsAt: e.startsAt, status: e.status }).from(e)
    .where(eq(e.workProgramId, p.id)).orderBy(desc(e.startsAt));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "UTC" });

  return (
    <ProgramView
      slug={slug} page={await page()}
      program={{
        id: p.id, title: p.title, program: p.program, year: p.year, termId: p.termId, termName: p.term.name,
        divisionName: p.divisionName, priority: p.priority, status: p.status, background: p.background,
        objective: p.objective, audience: p.audience, target: p.target, steps: p.steps, startMonth: p.startMonth,
        endMonth: p.endMonth, timeNote: p.timeNote, frequency: p.frequency, location: p.location, picName: p.picName,
        picText: p.picText, budget: p.budget, risks: p.risks, notes: p.notes, editable: p.editable,
        canDecide: p.canDecide, canReopen: p.canReopen, superiorName: p.superiorName,
        deletable: !p.everApproved, canAddReport: approved && p.stateOverride !== "dibatalkan" && canReport(scope, p),
        state: programState({ ...p, done: done.length }, currentMonth()),
        events: events.map((x) => ({
          id: x.id, title: x.title, date: x.startsAt ? x.startsAt.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }) : "",
          draft: x.status === "draft" || x.status === "cancelled",
        })),
        canCreateEvent: canManage && p.stateOverride !== "dibatalkan" && canWrite(access.tenantUser, "event") && canEdit(access.tenantUser, "event"),
        canOpenEvent: hasReadAccess(access.tenantUser, "event"),
        canEvaluate: approved && canManage, canDecideState: p.canDecideState,
        canLink: scope.manageAll && open && (candidates.length > 0 || done.length > 0),
        candidates: candidates.map((c) => ({ value: c.id, label: `${c.title} (${day(c.startDate)})` })),
        evaluations: notes.map((n) => ({
          id: n.id, date: day(n.meetingDate), note: n.note, followUp: n.followUp, actorName: n.actorName,
          removable: canManage && (scope.manageAll || n.actorId === userId),
        })),
        realizations: done.map((a) => ({
          id: a.id, title: a.title, participants: a.participants, outcome: a.outcome, spent: budgetTotal(a.budgetActual), verified: !!a.verifiedAt,
          date: day(a.startDate),
        })),
        logs: p.logs.map((l) => ({
          id: l.id, action: l.action, note: l.note, actorName: l.actorName,
          at: l.createdAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }),
        })),
      }}
    />
  );
}
