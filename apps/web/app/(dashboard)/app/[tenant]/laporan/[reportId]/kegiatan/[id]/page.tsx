import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { pageSettings } from "@/lib/page-settings";
import { publicUrl } from "@/lib/minio";
import { isUuid } from "@/lib/activities";
import { getReport, reportPageAccess } from "@/lib/report-access.server";
import { ActivityForm } from "@/components/reports/activity-form";

export default async function KegiatanDetailPage({ params }: { params: Promise<{ tenant: string; reportId: string; id: string }> }) {
  const { tenant: slug, reportId, id } = await params;
  const { editable, deletable } = await reportPageAccess(slug);
  if (!isUuid(id)) notFound();
  const report = await getReport(slug, reportId);

  const { db, schema } = createTenantDb(slug);
  const [row] = await db.select().from(schema.activities).where(eq(schema.activities.id, id)).limit(1);
  if (!row) notFound();

  const media = row.photoIds.length
    ? await db.select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
        .from(schema.media).where(inArray(schema.media.id, row.photoIds))
    : [];
  const urls = new Map(media.map((m) => [m.id, publicUrl(slug, (m.variants as Record<string, string> | null)?.thumbnail ?? m.path)]));

  const settingsDb = createTenantDb(slug);
  const page = pageSettings(await getSettings(settingsDb, "general"), await getSettings(settingsDb, "display"));

  return (
    <ActivityForm
      key={row.id}
      slug={slug}
      page={page}
      report={{ id: report.id, year: report.year, periodStart: report.periodStart, periodEnd: report.periodEnd }}
      id={row.id}
      editable={!row.workProgramId && !row.minutesId && editable}
      programId={row.workProgramId}
      minutesId={row.minutesId}
      deletable={!row.workProgramId && deletable}
      initialPhotos={row.photoIds.flatMap((p) => (urls.has(p) ? [{ id: p, url: urls.get(p)! }] : []))}
      initial={{
        kind: row.kind, program: row.program, title: row.title, startDate: row.startDate, endDate: row.endDate ?? "",
        location: row.location ?? "", audience: row.audience ?? "", participants: row.participants?.toString() ?? "",
        result: row.result ?? "", story: row.story ?? "", detail: row.detail, photoIds: row.photoIds, docUrl: row.docUrl ?? "",
      }}
    />
  );
}
