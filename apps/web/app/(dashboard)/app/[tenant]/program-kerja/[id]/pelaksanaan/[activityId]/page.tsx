import { notFound } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getTenantTimezone } from "@/lib/tenant-timezone.server";
import { isUuid } from "@/lib/activities";
import { RealizationForm } from "@/components/program-kerja/realization-form";
import { publicUrl, resolveMediaUrl } from "@/lib/minio";
import { getProgram } from "@/lib/work-program-data.server";
import { canReport, getRealization, publishedPosts } from "@/lib/work-realization.server";
import { budgetTotal } from "@/lib/work-program";
import { programPageAccess } from "../../../access";

export default async function RealizationPage({ params, searchParams }: {
  params: Promise<{ tenant: string; id: string; activityId: string }>; searchParams: Promise<{ event?: string }>;
}) {
  const { tenant: slug, id, activityId } = await params;
  const { event: eventId } = await searchParams;
  const { tc, scope, page } = await programPageAccess(slug);
  const isNew = activityId === "baru";
  const found = isNew ? null : await getRealization(tc, scope, id, activityId);
  const program = isNew ? await getProgram(tc, scope, id) : found?.program;
  if (!program) notFound();
  const editable = canReport(scope, program);
  if (isNew && (!editable || program.status !== "approved")) notFound();
  const a = found?.activity;

  // "Laporkan dari event ini": nama, tanggal, tempat, dan jumlah peserta sudah terisi (hanya event milik program ini)
  let from: { title: string; startDate: string; endDate: string; location: string; participants: string } | null = null;
  if (isNew && isUuid(eventId)) {
    const e = tc.schema.events, r = tc.schema.eventRegistrations;
    const [ev] = await tc.db.select().from(e).where(and(eq(e.id, eventId), eq(e.workProgramId, program.id))).limit(1);
    if (ev?.startsAt) {
      const zone = await getTenantTimezone(tc);
      const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });
      const heads = await tc.db.select({ status: r.status, n: sql<number>`count(*)::int` }).from(r).where(eq(r.eventId, ev.id)).groupBy(r.status);
      const count = heads.find((h) => h.status === "attended")?.n ?? heads.find((h) => h.status === "confirmed")?.n;
      from = {
        title: ev.title, startDate: day(ev.startsAt), endDate: ev.endsAt && day(ev.endsAt) > day(ev.startsAt) ? day(ev.endsAt) : "",
        location: ev.location ?? (ev.eventType === "online" ? "Daring" : ""), participants: count ? String(count) : "",
      };
    }
  }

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
        ...from,
      }}
      initialPhotos={photos}
      files={(a?.attachments ?? []).map((f) => ({ id: f.id, name: f.name, size: f.size }))}
      posts={await publishedPosts(tc)}
    />
  );
}
