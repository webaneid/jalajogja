import Link from "next/link";
import { Pencil } from "lucide-react";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { redirect } from "next/navigation";
import { and, desc, eq, isNull, like, notLike, or } from "drizzle-orm";
import { ORG_SOURCE, orgTargetLabel } from "@/lib/org-audience";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canAccess, canWrite, isOwnOnly } from "@/lib/permissions";
import { canModifyAnnouncement, canRemoveAnnouncement } from "@/lib/announcement-rules";
import { Button } from "@/components/ui/button";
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
    .where(and(
      isOwnOnly(user, "pengumuman") ? eq(a.authorId, user.id) : undefined,
      // Kiriman platform dan kabar otomatis antar-organisasi hanya muncul di lonceng
      or(isNull(a.source), notLike(a.source, "org%"), like(a.source, `${ORG_SOURCE}%`)),
    ))
    .orderBy(desc(a.updatedAt))
    .limit(200);

  const now = new Date();

  return (
    <ListPage title="Pengumuman" description={access.tenant.tenantType === "pusat" ? "Untuk pengurus organisasi (lonceng dashboard), atau publik dan anggota (lonceng website)." : "Sampai ke publik atau anggota lewat lonceng di website."}
      actions={canWrite(user, "pengumuman") && (
        <Button asChild><Link href={`/app/${slug}/pengumuman/new`}>Pengumuman Baru</Link></Button>
      )}>
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} empty="Belum ada pengumuman."
        columns={[
          { key: "title", header: "Judul", card: "title", cell: (r) => (
            <>
              {canModifyAnnouncement(user, r)
                ? <Link href={`/app/${slug}/pengumuman/${r.id}/edit`} className="font-medium hover:underline">{r.title}</Link>
                : <span className="font-medium">{r.title}</span>}
              {r.source && !r.source.startsWith(ORG_SOURCE) && <span className="ml-2 text-xs font-normal text-muted-foreground">otomatis</span>}
            </>
          ) },
          { key: "status", header: "Status", cell: (r) => {
            const expired = !!r.expiresAt && r.expiresAt <= now;
            return (
              <span className="flex flex-wrap gap-1">
                <Badge variant={r.status === "published" && !expired ? "default" : "secondary"}>{expired ? "Lewat batas" : STATUS[r.status]}</Badge>
                {r.urgency === "urgent" && <Badge variant="destructive">Urgent</Badge>}
              </span>
            );
          } },
          { key: "audience", header: "Penerima", cell: (r) => (r.source?.startsWith(ORG_SOURCE) ? orgTargetLabel(r.source) : r.audience === "public" ? "Publik" : "Anggota") },
          { key: "published", header: "Terbit", className: "whitespace-nowrap", cell: (r) => fmt(r.publishedAt) },
          { key: "expires", header: "Berlaku sampai", className: "whitespace-nowrap", cell: (r) => (r.expiresAt ? fmt(r.expiresAt) : "Tanpa batas") },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex items-center justify-end gap-2">
              {canModifyAnnouncement(user, r) && (
                <Link href={`/app/${slug}/pengumuman/${r.id}/edit`} title="Edit" className="text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></Link>
              )}
              {canRemoveAnnouncement(user, r) && <DeleteAnnouncementButton slug={slug} id={r.id} />}
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
