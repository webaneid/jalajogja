import { notFound } from "next/navigation";
import { ProgramView } from "@/components/program-kerja/program-view";
import { getProgram } from "@/lib/work-program-data.server";
import { programPageAccess } from "../access";

export default async function ProgramDetailPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const { tc, scope, page } = await programPageAccess(slug);
  const p = await getProgram(tc, scope, id);
  if (!p) notFound();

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
        logs: p.logs.map((l) => ({
          id: l.id, action: l.action, note: l.note, actorName: l.actorName,
          at: l.createdAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }),
        })),
      }}
    />
  );
}
