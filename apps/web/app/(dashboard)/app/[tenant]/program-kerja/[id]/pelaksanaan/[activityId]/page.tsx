import { notFound } from "next/navigation";
import { inArray } from "drizzle-orm";
import { RealizationForm } from "@/components/program-kerja/realization-form";
import { publicUrl, resolveMediaUrl } from "@/lib/minio";
import { getProgram } from "@/lib/work-program-data.server";
import { canReport, getRealization, publishedPosts } from "@/lib/work-realization.server";
import { budgetTotal } from "@/lib/work-program";
import { programPageAccess } from "../../../access";

export default async function RealizationPage({ params }: { params: Promise<{ tenant: string; id: string; activityId: string }> }) {
  const { tenant: slug, id, activityId } = await params;
  const { tc, scope, page } = await programPageAccess(slug);
  const isNew = activityId === "baru";
  const found = isNew ? null : await getRealization(tc, scope, id, activityId);
  const program = isNew ? await getProgram(tc, scope, id) : found?.program;
  if (!program) notFound();
  const editable = canReport(scope, program);
  if (isNew && (!editable || program.status !== "approved")) notFound();
  const a = found?.activity;

  const photoRows = a?.photoIds.length
    ? await tc.db.select().from(tc.schema.media).where(inArray(tc.schema.media.id, a.photoIds))
    : [];
  const photos = (a?.photoIds ?? []).flatMap((pid) => {
    const m = photoRows.find((r) => r.id === pid);
    return m ? [{ id: m.id, url: m.variants ? resolveMediaUrl(slug, m.path, m.variants as Record<string, string>, ["thumbnail"]) : publicUrl(slug, m.path) }] : [];
  });
  const text = (v: Record<string, number> | undefined) =>
    Object.fromEntries(Object.entries(v ?? {}).map(([k, n]) => [k, String(n)]));

  return (
    <RealizationForm
      key={a?.id ?? "baru"}
      slug={slug} page={await page()}
      program={{ id: program.id, title: program.title, program: program.program, audience: program.audience, location: program.location, budget: budgetTotal(program.budget) }}
      activityId={a?.id ?? null}
      editable={editable}
      canDelete={!!a && editable}
      canVerify={scope.manageAll && program.term.status !== "closed"}
      verified={a?.verifiedAt ? `oleh ${a.verifiedName}` : null}
      initial={{
        title: a?.title ?? program.title, startDate: a?.startDate ?? "", endDate: a?.endDate ?? "",
        location: a ? (a.location ?? "") : (program.location ?? ""), audience: a ? (a.audience ?? "") : program.audience,
        participants: a?.participants != null ? String(a.participants) : "", result: a?.result ?? "", story: a?.story ?? "",
        detail: (a?.detail ?? {}) as Record<string, string>, photoIds: a?.photoIds ?? [], outcome: a?.outcome ?? "",
        obstacles: a?.obstacles ?? "", budgetActual: text(a?.budgetActual), postIds: a?.postIds ?? [],
      }}
      initialPhotos={photos}
      files={(a?.attachments ?? []).map((f) => ({ id: f.id, name: f.name, size: f.size }))}
      posts={await publishedPosts(tc)}
    />
  );
}
