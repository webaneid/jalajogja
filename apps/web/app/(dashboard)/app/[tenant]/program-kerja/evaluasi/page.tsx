import { EvaluationBoard } from "@/components/program-kerja/evaluation-board";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";
import { evaluationRows } from "@/lib/work-evaluation.server";
import { visibleTerms } from "@/lib/work-program-data.server";
import { monthChoices } from "@/lib/work-program";
import { programPageAccess } from "../access";

export default async function EvaluationPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const { tenant: slug } = await params;
  const { periode } = await searchParams;
  const { tc, scope } = await programPageAccess(slug);
  const terms = await visibleTerms(tc, scope);
  const term = terms.find((t) => t.id === periode) ?? terms[0];
  if (!term) return <p className="p-6 text-sm text-muted-foreground">Belum ada periode kepengurusan.</p>;

  const rows = (await evaluationRows(tc, scope, term.id)).filter((r) => r.status === "approved");

  return (
    <EvaluationBoard
      key={term.id} slug={slug} termId={term.id} months={monthChoices(term, null)}
      terms={terms.map((t) => ({ value: t.id, label: `${t.name} (${TERM_STATUS_LABEL[t.status]})` }))}
      rows={rows.map((r) => ({
        id: r.id, title: r.title, program: r.program, divisionName: r.divisionName, startMonth: r.startMonth, endMonth: r.endMonth,
        status: r.status, state: r.state, target: r.target, frequency: r.frequency, done: r.done, achieved: r.achieved,
        budget: r.budget, spent: r.spent, lastNote: r.lastNote,
      }))}
    />
  );
}
