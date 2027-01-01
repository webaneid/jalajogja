"use client";

// Pembungkus tipis: formulirnya PostForm yang sama dengan berita (docs/rencana-pengumuman.md § 1).
import { PostForm, type PostFormProps } from "@/components/website/post-form";
import type { AnnouncementAudience, AnnouncementUrgency, ContentStatus } from "@jalajogja/db";
import type { SeoValues } from "@/components/seo/seo-panel";
import type { OrgTarget } from "@/lib/org-audience";

const NO_SEO: SeoValues = {
  metaTitle: "", metaDesc: "", focusKeyword: "", ogTitle: "", ogDescription: "", ogImageId: null, ogImageUrl: null,
  twitterCard: "summary", canonicalUrl: "", robots: "index,follow", schemaType: "Article", structuredData: "",
};

export type AnnouncementEditorData = {
  title: string; slug: string; excerpt: string; content: string | null; status: ContentStatus;
  coverId: string | null; coverUrl: string | null;
  audience: AnnouncementAudience; urgency: AnnouncementUrgency; expiresAt: string | null;
};

export function AnnouncementEditor({ slug, id, data, canUrgent, orgs, orgTarget }: {
  slug: string; id: string | null; data: AnnouncementEditorData; canUrgent: boolean;
  orgs?: { value: string; label: string }[]; orgTarget?: OrgTarget | null;
}) {
  const initialData: PostFormProps["initialData"] = {
    title: data.title, postSlug: data.slug, excerpt: data.excerpt, content: data.content, status: data.status,
    publishedAt: null, categoryId: null, tagIds: [], coverId: data.coverId, coverUrl: data.coverUrl,
    isFeatured: false, seo: NO_SEO,
  };
  return (
    <PostForm
      slug={slug}
      postId={id}
      initialData={initialData}
      categories={[]}
      tags={[]}
      announcement={{ audience: data.audience, urgency: data.urgency, expiresOn: data.expiresAt, canUrgent, orgs, orgTarget }}
    />
  );
}
