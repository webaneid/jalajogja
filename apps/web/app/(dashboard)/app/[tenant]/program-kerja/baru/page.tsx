import { redirect } from "next/navigation";
import { ProgramForm } from "@/components/program-kerja/program-form";
import { formOptions, visibleTerms } from "@/lib/work-program-data.server";
import { programPageAccess } from "../access";

export default async function ProgramBaruPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const { tenant: slug } = await params;
  const { periode } = await searchParams;
  const { tc, scope, page } = await programPageAccess(slug);
  const terms = await visibleTerms(tc, scope);
  const term = terms.find((t) => t.id === periode) ?? terms[0];
  if (!term || term.status === "closed") redirect(`/app/${slug}/program-kerja`);
  const divisions = await formOptions(tc, scope, term.id);
  if (!divisions.length) redirect(`/app/${slug}/program-kerja`);
  // Bawaan: divisi sendiri bila punya
  const own = divisions.find((d) => scope.own.includes(d.id)) ?? divisions[0]!;

  return (
    <ProgramForm
      slug={slug} id={null} term={term} divisions={divisions} page={await page()}
      initial={{
        termId: term.id, divisionId: own.id ?? "", program: null, year: null, title: "", priority: "sedang", background: "",
        objective: "", audience: "", target: "", steps: "", startMonth: "", endMonth: "", timeNote: "", frequency: "1",
        location: "", picOfficerId: "", picText: "", budget: {}, risks: "", notes: "",
      }}
    />
  );
}
