import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShareEvent } from "@/components/announcements/share-event";
import { Gallery } from "@/components/gallery/gallery";
import { MarkAnnouncementRead } from "@/components/announcements/announcement-center";
import { withoutStyledEmbeds } from "@/lib/announcements.server";
import { getOrgAnnouncement } from "@/lib/org-announcements.server";
import { splitPostBodySegments } from "@/lib/post-body-segments";
import { getTenantAccess } from "@/lib/tenant";

export default async function BacaPengumumanMasukPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  const row = await getOrgAnnouncement(access, id);
  if (!row) notFound();
  const segments = splitPostBodySegments(withoutStyledEmbeds(row.content), { tenantSlug: row.pusatSlug, baseUrl: `/${row.pusatSlug}` });

  return (
    <article className="max-w-3xl p-6">
      <MarkAnnouncementRead id={row.id} />
      <Link href={`/app/${slug}/pengumuman/masuk`} className="text-sm text-muted-foreground hover:text-foreground">← Pengumuman Masuk</Link>
      <h1 className="mt-3 text-2xl font-bold leading-tight">{row.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {row.sender} · {row.publishedAt.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}
      </p>
      {row.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.coverUrl} alt="" className="mt-5 w-full rounded-xl object-cover" />
      )}
      {row.excerpt && <p className="mt-5 whitespace-pre-line text-base leading-relaxed">{row.excerpt}</p>}
      {row.event && <ShareEvent title={row.event.title} url={row.event.url} />}
      <div className="mt-5 space-y-6">
        {segments.map((seg, i) => seg.type === "gallery" ? (
          <Gallery key={seg.key} items={seg.items} config={{ layout: "grid", columns: 3 }} param={seg.key} />
        ) : (
          <div key={i} className="prose prose-sm max-w-none [&_a]:text-primary [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
            dangerouslySetInnerHTML={{ __html: seg.html }} />
        ))}
      </div>
    </article>
  );
}
