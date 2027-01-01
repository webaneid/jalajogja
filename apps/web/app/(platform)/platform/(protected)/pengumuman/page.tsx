import { redirect } from "next/navigation";
import { NoticeForm } from "@/components/notices/notice-form";
import { SentList } from "@/components/notices/sent-list";
import { listSent, listTargetOrgs } from "@/lib/notices.server";
import { getPlatformSession } from "@/lib/platform-auth";
import { deletePlatformNoticeAction, sendPlatformNoticeAction } from "./actions";

export default async function PlatformNoticePage() {
  const session = await getPlatformSession();
  if (!session) redirect("/platform/login");
  if (session.role === "staff") redirect("/platform/dashboard");
  const [orgs, sent] = await Promise.all([listTargetOrgs(), listSent(null)]);

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Pengumuman</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Pemeliharaan, gangguan, atau fitur baru. Muncul di lonceng dashboard organisasi.</p>
      </div>
      <NoticeForm orgs={orgs} types={["pusat", "cabang", "forum", "marhalah"]} send={sendPlatformNoticeAction} />
      <h2 className="pt-2 text-sm font-semibold">Terkirim</h2>
      <SentList items={sent} remove={deletePlatformNoticeAction} />
    </div>
  );
}
