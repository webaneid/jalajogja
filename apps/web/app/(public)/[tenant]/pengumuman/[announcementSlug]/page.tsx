import type { Metadata } from "next";
import Link from "next/link";
import { announcementContext } from "@/lib/announcement-page.server";
import { getAnnouncement } from "@/lib/announcements.server";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { splitPostBodySegments } from "@/lib/post-body-segments";
import { Gallery } from "@/components/gallery/gallery";
import { MarkAnnouncementRead } from "@/components/announcements/announcement-center";

type Params = Promise<{ tenant: string; announcementSlug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug, announcementSlug } = await params;
  const { viewer } = await announcementContext(slug);
  const row = await getAnnouncement(slug, announcementSlug, viewer);
  // Khusus anggota: judul tidak pernah masuk pratinjau tautan atau mesin pencari
  if (!row || row.audience !== "public") return { title: "Pengumuman", robots: { index: false, follow: false } };
  return {
    title: row.title,
    description: row.excerpt ?? undefined,
    openGraph: { title: row.title, description: row.excerpt ?? undefined, images: row.coverUrl ? [row.coverUrl] : undefined },
  };
}

export default async function BacaPengumumanPage({ params }: { params: Params }) {
  const { tenant: slug, announcementSlug } = await params;
  const { viewer } = await announcementContext(slug);
  const baseUrl = await resolveBaseUrl(slug);
  const row = await getAnnouncement(slug, announcementSlug, viewer);

  if (!row) {
    const here = `${baseUrl}/pengumuman/${encodeURIComponent(announcementSlug)}`;
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold">Pengumuman tidak tersedia</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {viewer.userId ? "Pengumuman ini sudah berakhir atau hanya untuk anggota." : "Sudah berakhir, atau khusus anggota."}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          {!viewer.userId && <Link href={`${baseUrl}/login?redirect=${here}`} className="btn btn-primary btn-sm">Masuk</Link>}
          <Link href={`${baseUrl}/pengumuman`} className="btn btn-ghost btn-sm">Semua pengumuman</Link>
        </div>
      </div>
    );
  }

  const segments = splitPostBodySegments(row.content, { tenantSlug: slug, baseUrl });

  return (
    <article className="max-w-7xl mx-auto px-4 py-8">
      <MarkAnnouncementRead id={row.id} />
      <div className="mx-auto max-w-3xl">
        <Link href={`${baseUrl}/pengumuman`} className="text-sm text-muted-foreground hover:text-foreground">← Pengumuman</Link>
        <h1 className="mt-3 text-2xl md:text-3xl font-bold leading-tight">{row.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {row.publishedAt!.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}
          {row.division ? ` · ${row.division}` : ""}
          {row.audience === "members" ? " · Khusus anggota" : ""}
        </p>
        {row.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.coverUrl} alt="" className="mt-5 w-full rounded-xl object-cover" />
        )}
        {row.excerpt && <p className="mt-5 text-base font-medium leading-relaxed text-muted-foreground">{row.excerpt}</p>}
        <div className="mt-5 space-y-6">
          {segments.map((seg, i) =>
            seg.type === "gallery" ? (
              <Gallery key={seg.key} items={seg.items} config={{ layout: "grid", columns: 3 }} param={seg.key} />
            ) : (
              <div
                key={i}
                className="prose prose-sm max-w-none [&_p]:my-3 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic"
                dangerouslySetInnerHTML={{ __html: seg.html }}
              />
            ),
          )}
        </div>
      </div>
    </article>
  );
}
