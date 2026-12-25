import type { Metadata } from "next";
import Link from "next/link";
import { announcementContext } from "@/lib/announcement-page.server";
import { listAnnouncements } from "@/lib/announcements.server";
import { resolveBaseUrl } from "@/lib/resolve-base-url";

export const metadata: Metadata = { title: "Pengumuman" };

export default async function PengumumanPublikPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const { viewer } = await announcementContext(slug);
  const baseUrl = await resolveBaseUrl(slug);
  const items = await listAnnouncements(slug, viewer, 100);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold">Pengumuman</h1>
      {!viewer.userId && (
        <p className="mt-1 text-sm text-muted-foreground">
          <Link href={`${baseUrl}/login?redirect=${baseUrl}/pengumuman`} className="underline">Masuk</Link> untuk melihat pengumuman khusus anggota.
        </p>
      )}
      {items.length === 0 ? (
        <p className="mt-6 rounded-lg border border-border p-6 text-sm text-muted-foreground">Belum ada pengumuman.</p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={`${baseUrl}${i.path}`} className="block h-full overflow-hidden rounded-xl border border-border bg-background hover:shadow-md transition-shadow">
                {i.coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.coverUrl} alt="" className="aspect-video w-full object-cover" />
                )}
                <div className="p-4">
                  <p className="text-xs text-muted-foreground">
                    {new Date(i.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}
                    {i.membersOnly ? " · Khusus anggota" : ""}
                  </p>
                  <h2 className="mt-1 font-semibold leading-snug">
                    {i.urgent && <span className="mr-1 rounded bg-red-600 px-1 py-0.5 text-[10px] font-bold text-white">PENTING</span>}
                    {i.title}
                  </h2>
                  {i.excerpt && <p className="mt-1 text-sm text-muted-foreground line-clamp-3">{i.excerpt}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
