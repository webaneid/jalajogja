import { redirect } from "next/navigation";
import { NoticeForm } from "@/components/notices/notice-form";
import { SentList } from "@/components/notices/sent-list";
import { listSent, listTargetOrgs } from "@/lib/notices.server";
import { canManageMembership } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { deleteNoticeAction, sendNoticeAction } from "../actions";

export default async function SendNoticePage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (access.tenant.tenantType !== "pusat" || !canManageMembership(access.tenantUser)) redirect(`/app/${slug}/notifikasi`);
  const [orgs, sent] = await Promise.all([listTargetOrgs(access.tenant.id), listSent(access.tenant.id)]);

  return (
    <div className="max-w-3xl space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Kirim ke Organisasi</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Muncul di lonceng dashboard pengurus organisasi yang dituju.</p>
      </div>
      <NoticeForm orgs={orgs} types={["cabang", "forum", "marhalah"]} send={sendNoticeAction.bind(null, slug)} />
      <h2 className="pt-2 text-sm font-semibold">Terkirim</h2>
      <SentList items={sent} remove={deleteNoticeAction.bind(null, slug)} />
    </div>
  );
}
