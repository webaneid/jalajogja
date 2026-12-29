import { ProgramList } from "@/components/program-kerja/program-list";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";
import { listPrograms, visibleTerms } from "@/lib/work-program-data.server";
import { canManageProgram, isMyTurn } from "@/lib/work-program-access.server";
import { programPageAccess } from "./access";

export default async function ProgramKerjaPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const { tenant: slug } = await params;
  const { periode } = await searchParams;
  const { tc, scope } = await programPageAccess(slug);
  const terms = await visibleTerms(tc, scope);
  const term = terms.find((t) => t.id === periode) ?? terms[0];

  if (!term) {
    return <p className="p-6 text-sm text-muted-foreground">Belum ada periode kepengurusan. Buat dulu di Pengurus → Periode.</p>;
  }
  const rows = await listPrograms(tc, scope, term.id);
  const canAdd = term.status !== "closed" && (scope.manageAll || scope.activeTermId === term.id);

  return (
    <ProgramList
      key={term.id}
      slug={slug}
      termId={term.id}
      terms={terms.map((t) => ({ value: t.id, label: `${t.name} (${TERM_STATUS_LABEL[t.status]})` }))}
      canAdd={canAdd && (scope.manageAll || scope.own.some((d) => canManageProgram(scope, term.id, d)))}
      rows={rows.map((r) => ({
        id: r.id, title: r.title, program: r.program, divisionName: r.divisionName, year: r.year, objective: r.objective,
        target: r.target, audience: r.audience, startMonth: r.startMonth, endMonth: r.endMonth, timeNote: r.timeNote,
        canSubmit: r.status === "draft" && term.status !== "closed" && canManageProgram(scope, r.termId, r.divisionId),
        canDecide: r.status === "submitted" && term.status !== "closed" && isMyTurn(scope, r.termId, r.divisionId),
        done: r.done,
        frequency: r.frequency, location: r.location, picName: r.picName, picText: r.picText, budget: r.budget, status: r.status,
      }))}
    />
  );
}
