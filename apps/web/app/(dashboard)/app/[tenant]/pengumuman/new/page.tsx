import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite } from "@/lib/permissions";
import { canPublishUrgent } from "@/lib/announcement-rules";
import { AnnouncementEditor } from "@/components/announcements/announcement-editor";

export default async function PengumumanBaruPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "pengumuman")) redirect(`/app/${slug}/dashboard`);

  return (
    <AnnouncementEditor
      slug={slug}
      id={null}
      canUrgent={canPublishUrgent(access.tenantUser)}
      data={{
        title: "", slug: "", excerpt: "", content: null, status: "draft", coverId: null, coverUrl: null,
        audience: "members", urgency: "normal", expiresAt: null,
      }}
    />
  );
}
