import { redirect } from "next/navigation";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { MinutesForm } from "@/components/minutes/minutes-form";
import { pageSettings } from "@/lib/page-settings";
import { activeOfficers, minutesAccess } from "@/lib/minutes.server";

export default async function NewMinutesPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await minutesAccess(slug);
  if (!access?.canWrite) redirect(`/app/${slug}/notulensi`);
  const officers = await activeOfficers(slug);
  const settingsDb = createTenantDb(slug);
  const page = pageSettings(await getSettings(settingsDb, "general"), await getSettings(settingsDb, "display"));
  return (
    <MinutesForm page={page} slug={slug} id={null} editable deletable={false} notulisName={null} initialPhotos={[]}
      leaders={officers.map((o) => ({ value: o.id, label: `${o.name} — ${o.position}` }))} />
  );
}
