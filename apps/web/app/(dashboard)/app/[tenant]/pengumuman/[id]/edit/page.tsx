import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite } from "@/lib/permissions";
import { canAddressOrgs, canModifyAnnouncement, canPublishUrgent } from "@/lib/announcement-rules";
import { listTargetOrgs } from "@/lib/org-announcements.server";
import { parseOrgSource } from "@/lib/org-audience";
import { publicUrl } from "@/lib/minio";
import { AnnouncementEditor } from "@/components/announcements/announcement-editor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function UbahPengumumanPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  const user = access.tenantUser;
  if (!canWrite(user, "pengumuman")) redirect(`/app/${slug}/pengumuman`);
  if (!UUID.test(id)) notFound();

  const { db, schema } = createTenantDb(slug);
  const a = schema.announcements;
  const [row] = await db.select({
    title: a.title, slug: a.slug, excerpt: a.excerpt, content: a.content, status: a.status, coverId: a.coverId,
    coverPath: schema.media.path, audience: a.audience, urgency: a.urgency, expiresAt: a.expiresAt,
    authorId: a.authorId, source: a.source,
  }).from(a).leftJoin(schema.media, eq(schema.media.id, a.coverId)).where(eq(a.id, id)).limit(1);
  if (!row) notFound();

  // Aturan yang sama dengan server action — halaman edit tidak dibuka bila simpan pasti ditolak
  if (!canModifyAnnouncement(user, row)) redirect(`/app/${slug}/pengumuman`);

  const orgs = access.tenant.tenantType === "pusat" && canAddressOrgs(user) ? await listTargetOrgs() : undefined;

  return (
    <AnnouncementEditor
      slug={slug}
      id={id}
      canUrgent={canPublishUrgent(user)}
      orgs={orgs}
      orgTarget={parseOrgSource(row.source)}
      data={{
        title: row.title, slug: row.slug, excerpt: row.excerpt ?? "", content: row.content, status: row.status,
        coverId: row.coverId, coverUrl: row.coverPath ? publicUrl(slug, row.coverPath) : null,
        audience: row.audience, urgency: row.urgency, expiresAt: row.expiresAt?.toISOString() ?? null,
      }}
    />
  );
}
