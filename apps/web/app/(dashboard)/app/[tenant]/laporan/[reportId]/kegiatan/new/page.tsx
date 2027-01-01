import { redirect } from "next/navigation";
import { getReport, reportPageAccess } from "@/lib/report-access.server";
import { createTenantDb as tenantDb, getSettings } from "@jalajogja/db";
import { pageSettings } from "@/lib/page-settings";
import { ActivityForm } from "@/components/reports/activity-form";

export default async function KegiatanBaruPage({ params }: { params: Promise<{ tenant: string; reportId: string }> }) {
  const { tenant: slug, reportId } = await params;
  const { editable } = await reportPageAccess(slug);
  if (!editable) redirect(`/app/${slug}/laporan/${reportId}`);
  const report = await getReport(slug, reportId);

  const settingsDb = tenantDb(slug);
  const page = pageSettings(await getSettings(settingsDb, "general"), await getSettings(settingsDb, "display"));

  return <ActivityForm programId={null} page={page} slug={slug} report={{ id: report.id, year: report.year, periodStart: report.periodStart, periodEnd: report.periodEnd }} id={null} editable deletable={false} initialPhotos={[]} />;
}
