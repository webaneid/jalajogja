import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { Button } from "@/components/ui/button";
import { minutesAccess } from "@/lib/minutes.server";

export default async function NotulensiPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await minutesAccess(slug);
  if (!access) redirect(`/app/${slug}/dashboard`);

  const { db, schema } = createTenantDb(slug);
  const t = schema.meetingMinutes;
  const rows = await db.select({
    id: t.id, title: t.title, meetingType: t.meetingType, meetingDate: t.meetingDate,
    leaderName: t.leaderName, notulisName: t.notulisName,
  }).from(t).where(access.ownOnly ? eq(t.notulisUserId, access.tenantUser.id) : undefined)
    .orderBy(desc(t.meetingDate), desc(t.createdAt)).limit(200);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Notulensi Rapat</h1>
        {access.canWrite && <Button asChild><Link href={`/app/${slug}/notulensi/new`}>Buat Notulen</Link></Button>}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Belum ada notulen.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/app/${slug}/notulensi/${r.id}`} className="block p-4 hover:bg-accent">
                <p className="font-medium">{r.title}</p>
                <p className="text-sm text-muted-foreground">
                  {r.meetingType} · {new Date(`${r.meetingDate}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
                  {" "}· Pimpinan: {r.leaderName} · Notulis: {r.notulisName}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
