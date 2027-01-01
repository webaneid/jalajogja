import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite } from "@/lib/permissions";
import { canAddressOrgs, canPublishUrgent } from "@/lib/announcement-rules";
import { listTargetOrgs } from "@/lib/org-announcements.server";
import { AnnouncementEditor } from "@/components/announcements/announcement-editor";

export default async function PengumumanBaruPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "pengumuman")) redirect(`/app/${slug}/dashboard`);

  const orgs = access.tenant.tenantType === "pusat" && canAddressOrgs(access.tenantUser) ? await listTargetOrgs() : undefined;

  return (
    <AnnouncementEditor
      slug={slug}
      id={null}
      canUrgent={canPublishUrgent(access.tenantUser)}
      orgs={orgs}
      orgTarget={orgs ? { target: "all", tenantIds: [] } : null}
      data={{
        title: "", slug: "", excerpt: "", content: null, status: "draft", coverId: null, coverUrl: null,
        audience: "members", urgency: "normal", expiresAt: null,
      }}
    />
  );
}
