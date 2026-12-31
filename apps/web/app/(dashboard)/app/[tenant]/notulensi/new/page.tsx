import { redirect } from "next/navigation";
import { MinutesForm } from "@/components/minutes/minutes-form";
import { activeOfficers, minutesAccess } from "@/lib/minutes.server";

export default async function NewMinutesPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await minutesAccess(slug);
  if (!access?.canWrite) redirect(`/app/${slug}/notulensi`);
  const officers = await activeOfficers(slug);
  return (
    <MinutesForm slug={slug} id={null} editable deletable={false} notulisName={null} initialPhotos={[]}
      leaders={officers.map((o) => ({ value: o.id, label: `${o.name} — ${o.position}` }))} />
  );
}
