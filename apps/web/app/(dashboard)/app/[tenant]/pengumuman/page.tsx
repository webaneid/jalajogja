import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canAccess, canWrite, isOwnOnly } from "@/lib/permissions";
import { canModifyAnnouncement, canRemoveAnnouncement } from "@/lib/announcement-rules";
import { Badge } from "@/components/ui/badge";
import { DeleteAnnouncementButton } from "@/components/announcements/delete-announcement-button";

const STATUS = { draft: "Draft", published: "Terbit", archived: "Arsip" } as const;

function fmt(d: Date | null) {
  return d ? d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }) : "—";
}

export default async function PengumumanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  const user = access.tenantUser;
  if (!canAccess(user, "pengumuman", "own")) redirect(`/app/${slug}/dashboard`);

  const { db, schema } = createTenantDb(slug);
  const a = schema.announcements;
  const rows = await db.select({
    id: a.id, title: a.title, status: a.status, audience: a.audience, urgency: a.urgency,
    expiresAt: a.expiresAt, publishedAt: a.publishedAt, authorId: a.authorId, source: a.source,
  }).from(a)
    .where(isOwnOnly(user, "pengumuman") ? eq(a.authorId, user.id) : undefined)
    .orderBy(desc(a.updatedAt))
    .limit(200);

  const now = new Date();

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pengumuman</h1>
          <p className="text-sm text-muted-foreground mt-1">Sampai ke publik atau anggota lewat lonceng di website.</p>
        </div>
        {canWrite(user, "pengumuman") && (
          <Link href={`/app/${slug}/pengumuman/new`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Pengumuman Baru
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-border p-6 text-sm text-muted-foreground">Belum ada pengumuman.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => {
            const editable = canModifyAnnouncement(user, r);
            const deletable = canRemoveAnnouncement(user, r);
            const expired = !!r.expiresAt && r.expiresAt <= now;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  {editable
                    ? <Link href={`/app/${slug}/pengumuman/${r.id}/edit`} className="font-medium hover:underline">{r.title}</Link>
                    : <span className="font-medium">{r.title}</span>}
                  <p className="text-xs text-muted-foreground">
                    Terbit {fmt(r.publishedAt)} · Berlaku sampai {r.expiresAt ? fmt(r.expiresAt) : "tanpa batas"}
                    {r.source ? " · otomatis" : ""}
                  </p>
                </div>
                <Badge variant={r.status === "published" && !expired ? "default" : "secondary"}>
                  {expired ? "Lewat batas" : STATUS[r.status]}
                </Badge>
                <Badge variant="outline">{r.audience === "public" ? "Publik" : "Anggota"}</Badge>
                {r.urgency === "urgent" && <Badge variant="destructive">Urgent</Badge>}
                {deletable && <DeleteAnnouncementButton slug={slug} id={r.id} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
