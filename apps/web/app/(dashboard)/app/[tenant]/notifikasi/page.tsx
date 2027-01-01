import Link from "next/link";
import { redirect } from "next/navigation";
import { MarkRead } from "@/components/notices/mark-read";
import { getInbox } from "@/lib/notices.server";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";

export default async function NotificationsPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const [access, session] = await Promise.all([getTenantAccess(slug), getCurrentSession()]);
  if (!access || !session?.user) redirect("/app/login");
  const items = await getInbox(access, session.user.id);

  return (
    <div className="max-w-3xl space-y-4 p-6">
      <MarkRead slug={slug} />
      <div>
        <h1 className="text-2xl font-bold">Notifikasi</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Kabar dari Jalakarta, IKPM Pusat, dan organisasi lain.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Belum ada notifikasi.</p>}
      <ul className="space-y-3">
        {items.map((n) => (
          <li key={n.id} className={`space-y-1 rounded-lg border p-4 ${n.readAt ? "border-border bg-card" : "border-primary/40 bg-primary/5"}`}>
            <p className="text-sm font-semibold">{n.title}{n.important && <span className="ml-2 text-xs font-medium text-red-600">Penting</span>}</p>
            <p className="text-xs text-muted-foreground">
              {n.senderName} · {n.createdAt.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}
            </p>
            {n.body && <p className="whitespace-pre-line text-sm">{n.body}</p>}
            {n.link && <Link href={`/app/${slug}/${n.link}`} className="text-sm font-medium text-primary hover:underline">Buka</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
