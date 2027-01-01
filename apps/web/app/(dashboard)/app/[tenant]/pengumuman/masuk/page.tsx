import Link from "next/link";
import { redirect } from "next/navigation";
import { listOrgInbox } from "@/lib/org-announcements.server";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";

// Pengumuman yang DITERIMA organisasi ini; terbuka untuk semua pengurus
export default async function PengumumanMasukPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const [access, session] = await Promise.all([getTenantAccess(slug), getCurrentSession()]);
  if (!access || !session?.user) redirect("/app/login");
  const items = await listOrgInbox(access, session.user.id);

  return (
    <div className="max-w-3xl space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Pengumuman Masuk</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Dari Jalakarta, IKPM Pusat, dan organisasi lain.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Belum ada pengumuman.</p>}
      <ul className="space-y-3">
        {items.map((n) => (
          <li key={n.id}>
            <Link href={`/app/${slug}${n.path}`} className={`block rounded-lg border p-4 hover:bg-accent/50 ${n.read ? "border-border bg-card" : "border-primary/40 bg-primary/5"}`}>
              <p className="text-sm font-semibold">{n.title}{n.urgent && <span className="ml-2 text-xs font-medium text-red-600">Penting</span>}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {n.sender ? `${n.sender} · ` : ""}{new Date(n.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}
              </p>
              {n.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{n.excerpt}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
