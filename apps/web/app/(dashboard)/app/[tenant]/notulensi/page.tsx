import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { Eye } from "lucide-react";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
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

  const date = (v: string) => new Date(`${v}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  return (
    <ListPage title="Notulensi Rapat" description={`${rows.length} notulen`}
      actions={access.canWrite && <Button asChild><Link href={`/app/${slug}/notulensi/new`}>Buat Notulen</Link></Button>}>
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/notulensi/${r.id}`} empty="Belum ada notulen."
        columns={[
          { key: "title", header: "Judul", card: "title", cell: (r) => <span className="font-medium">{r.title}</span> },
          { key: "type", header: "Jenis", cell: (r) => r.meetingType },
          { key: "date", header: "Tanggal", className: "whitespace-nowrap", cell: (r) => date(r.meetingDate) },
          { key: "leader", header: "Pimpinan", cell: (r) => r.leaderName },
          { key: "notulis", header: "Notulis", cell: (r) => r.notulisName },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex justify-end">
              <Link href={`/app/${slug}/notulensi/${r.id}`} title="Buka" className="text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /></Link>
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
