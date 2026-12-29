import { notFound, redirect } from "next/navigation";
import { ProgramForm } from "@/components/program-kerja/program-form";
import { formOptions, getProgram } from "@/lib/work-program-data.server";
import { programPageAccess } from "../../access";

export default async function ProgramUbahPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const { tc, scope, page } = await programPageAccess(slug);
  const p = await getProgram(tc, scope, id);
  if (!p) notFound();
  if (!p.editable) redirect(`/app/${slug}/program-kerja/${p.id}`);

  return (
    <ProgramForm
      slug={slug} id={p.id} term={p.term} divisions={await formOptions(tc, scope, p.termId)} page={await page()}
      initial={{
        termId: p.termId, divisionId: p.divisionId ?? "", program: p.program, year: p.year, title: p.title,
        priority: p.priority, background: p.background ?? "", objective: p.objective, audience: p.audience,
        target: p.target, steps: p.steps ?? "", startMonth: p.startMonth, endMonth: p.endMonth, timeNote: p.timeNote ?? "",
        frequency: String(p.frequency), location: p.location ?? "", picOfficerId: p.picOfficerId ?? "", picText: p.picText ?? "",
        budget: Object.fromEntries(Object.entries(p.budget).map(([k, v]) => [k, String(v)])),
        risks: p.risks ?? "", notes: p.notes ?? "",
      }}
    />
  );
}
