import { notFound, redirect } from "next/navigation";
import { inArray } from "drizzle-orm";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { MinutesForm } from "@/components/minutes/minutes-form";
import { pageSettings } from "@/lib/page-settings";
import { publicUrl } from "@/lib/minio";
import { activeOfficers, getMinutes, minutesAccess } from "@/lib/minutes.server";

export default async function MinutesDetailPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await minutesAccess(slug);
  if (!access) redirect(`/app/${slug}/dashboard`);
  const row = await getMinutes(slug, access, id);
  if (!row) notFound();

  const { db, schema } = createTenantDb(slug);
  const [officers, media] = await Promise.all([
    activeOfficers(slug),
    row.photoIds.length
      ? db.select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants }).from(schema.media).where(inArray(schema.media.id, row.photoIds))
      : Promise.resolve([]),
  ]);
  const page = pageSettings(await getSettings(createTenantDb(slug), "general"));
  const leaders = officers.map((o) => ({ value: o.id, label: `${o.name} — ${o.position}` }));
  if (row.leaderOfficerId && !leaders.some((l) => l.value === row.leaderOfficerId)) {
    leaders.push({ value: row.leaderOfficerId, label: `${row.leaderName} — ${row.leaderPosition}` });
  }
  const urls = new Map(media.map((m) => [m.id, publicUrl(slug, (m.variants as Record<string, string> | null)?.thumbnail ?? m.path)]));

  return (
    <MinutesForm page={page} slug={slug} id={row.id} editable={access.canWrite} deletable={access.canDelete}
      notulisName={row.notulisName} leaders={leaders}
      initialPhotos={row.photoIds.flatMap((p) => (urls.has(p) ? [{ id: p, url: urls.get(p)! }] : []))}
      initial={{
        title: row.title, meetingType: row.meetingType, meetingDate: row.meetingDate,
        startTime: row.startTime ?? "", endTime: row.endTime ?? "", location: row.location ?? "",
        audience: row.audience ?? "", leaderOfficerId: row.leaderOfficerId ?? "",
        attendees: row.attendees, agendas: row.agendas, nextMeeting: row.nextMeeting ?? "",
        story: row.story ?? "", photoIds: row.photoIds, docUrl: row.docUrl ?? "",
      }} />
  );
}
