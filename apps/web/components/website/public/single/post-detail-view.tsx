// Logic fetch+render post detail — diekstrak dari app/(public)/[tenant]/post/[slug]/page.tsx
// (docs/arsitektur-import-export-post-wordpress.md § 5, Fase 2.4) supaya bisa dipanggil dari
// DUA route: folder statis /post/{slug} (mode permalink "default") DAN catch-all [...slug]
// (mode permalink post_name/date_name/category_name/category_date_name). Pure code motion —
// JANGAN ubah logic apa pun di sini tanpa alasan yang sama-sama berlaku untuk kedua route.
import { DesktopTitle } from "@/components/website/public/desktop-title";
import { getSeoExtras } from "@/lib/seo-extras.server";
import { JsonLd } from "@/components/seo/json-ld";
import { articleLd, breadcrumbLd } from "@/lib/structured-data";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import { eq, and, ne, inArray, desc } from "drizzle-orm";
import { createTenantDb, db, tenants, getSetting, user as authUser, members } from "@jalajogja/db";
import { resolveMediaUrl } from "@/lib/minio";
import { splitPostBodySegments } from "@/lib/post-body-segments";
import { Gallery } from "@/components/gallery/gallery";
import { recordView, hashIp } from "@/lib/view-counter";
import { WidgetArea } from "@/components/website/public/widget-area";
import { PublicButton } from "@/components/website/public/ui/public-button";
import { PostCard } from "@/components/website/public/post-cards/post-card";
import type { PostCardData } from "@/lib/post-card-templates";
import { resolvePostHrefs } from "@/lib/post-permalink.server";
import type { Metadata } from "next";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getPublicNavMenu } from "@/lib/get-public-nav-menu";
import { SingleFeatureImage } from "@/components/website/public/single/single-feature-image";
import { CategoryPill } from "@/components/website/public/single/category-pill";
import { SocialShareCard } from "@/components/website/public/single/social-share-card";

// ── Date formatter ─────────────────────────────────────────────────────────────

function formatPostDate(date: Date, timezone: string): string {
  const tz = timezone || "Asia/Jakarta";

  // "Selasa, 20 April 2026"
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(date);

  // "00.00" (24 jam, titik sebagai pemisah)
  const timeParts = new Intl.DateTimeFormat("id-ID", {
    timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(date);
  const hour   = timeParts.find(p => p.type === "hour")?.value   ?? "00";
  const minute = timeParts.find(p => p.type === "minute")?.value ?? "00";

  // Abbreviasi timezone: WIB / WITA / WIT / GMT+X
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, timeZoneName: "short",
  }).formatToParts(date);
  const tzAbbr = tzParts.find(p => p.type === "timeZoneName")?.value ?? "";

  return `${datePart} | ${hour}.${minute} ${tzAbbr}`;
}

// ── Data fetcher ───────────────────────────────────────────────────────────────

async function getPost(tenantSlug: string, postSlug: string) {
  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, tenantSlug))
    .limit(1);

  if (!tenant?.isActive) return null;

  const tenantClient             = createTenantDb(tenantSlug);
  const { db: tenantDb, schema } = tenantClient;

  const [post] = await tenantDb
    .select({
      id:           schema.posts.id,
      title:        schema.posts.title,
      excerpt:      schema.posts.excerpt,
      content:      schema.posts.content,
      status:       schema.posts.status,
      coverId:      schema.posts.coverId,
      authorId:     schema.posts.authorId,
      displayAuthorId: schema.posts.displayAuthorId,
      editorId:        schema.posts.editorId,
      categoryId:   schema.posts.categoryId,
      publishedAt:  schema.posts.publishedAt,
      updatedAt:    schema.posts.updatedAt,
      metaTitle:    schema.posts.metaTitle,
      metaDesc:     schema.posts.metaDesc,
      ogTitle:      schema.posts.ogTitle,
      ogDesc:       schema.posts.ogDescription,
      categoryName: schema.postCategories.name,
      categorySlug: schema.postCategories.slug,
    })
    .from(schema.posts)
    .leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
    .where(eq(schema.posts.slug, postSlug))
    .limit(1);

  if (!post || post.status !== "published") return null;

  // Resolve cover
  let coverUrl:     string | null = null;
  let coverAlt:     string | null = null;
  let coverTitle:   string | null = null;
  let coverCaption: string | null = null;
  if (post.coverId) {
    const [media] = await tenantDb
      .select({ path: schema.media.path, variants: schema.media.variants, altText: schema.media.altText, title: schema.media.title, caption: schema.media.caption })
      .from(schema.media)
      .where(eq(schema.media.id, post.coverId))
      .limit(1);
    if (media) {
      const vv = media.variants as Record<string, string> | null;
      coverUrl     = resolveMediaUrl(tenantSlug, media.path, vv);
      coverAlt     = media.altText;
      coverTitle   = media.title;
      coverCaption = media.caption;
    }
  }

  // Timezone dari settings
  const timezone = (await getSetting<string>(tenantClient, "timezone", "general")) ?? "Asia/Jakarta";

  // Resolve byline — display_author_id → post_authors (BARU, lihat docs/arsitektur-penulis-post.md
  // § 3). NULL → fallback ke resolusi authorId lama (pemilik draft internal, tidak pernah diubah).
  let authorName:   string | null = null;
  let authorAvatar: string | null = null;
  let authorBio:    string | null = null;

  if (post.displayAuthorId) {
    const [pa] = await tenantDb
      .select({ name: schema.postAuthors.name, bio: schema.postAuthors.bio, avatarUrl: schema.postAuthors.avatarUrl })
      .from(schema.postAuthors)
      .where(eq(schema.postAuthors.id, post.displayAuthorId))
      .limit(1);
    if (pa) {
      authorName   = pa.name;
      authorBio    = pa.bio;
      authorAvatar = pa.avatarUrl;
    }
  }

  if (!authorName && post.authorId) {
    const [tenantUser] = await tenantDb
      .select({ betterAuthUserId: schema.users.betterAuthUserId })
      .from(schema.users)
      .where(eq(schema.users.id, post.authorId))
      .limit(1);

    if (tenantUser) {
      const [au] = await db
        .select({ name: authUser.name, email: authUser.email })
        .from(authUser)
        .where(eq(authUser.id, tenantUser.betterAuthUserId))
        .limit(1);

      if (au) {
        authorName = au.name;

        // Cek photoUrl dari members (alumni IKPM yang juga pengurus)
        const [mem] = await db
          .select({ photoUrl: members.photoUrl })
          .from(members)
          .where(eq(members.betterAuthUserId, tenantUser.betterAuthUserId))
          .limit(1);

        if (mem?.photoUrl) {
          authorAvatar = mem.photoUrl;
        }   // tanpa foto → avatar umum; hash email login tidak pernah ditaruh di URL publik
      }
    }
  }

  // Byline editor — selalu opsional, tidak punya fallback (beda dari Penulis)
  let editorName: string | null = null;
  if (post.editorId) {
    const [ed] = await tenantDb
      .select({ name: schema.postAuthors.name })
      .from(schema.postAuthors)
      .where(eq(schema.postAuthors.id, post.editorId))
      .limit(1);
    editorName = ed?.name ?? null;
  }

  // Fetch tag IDs untuk related posts
  const tagRows = await tenantDb
    .select({ tagId: schema.postTagPivot.tagId })
    .from(schema.postTagPivot)
    .where(eq(schema.postTagPivot.postId, post.id));
  const tagIds = tagRows.map(r => r.tagId);

  // Href post ini sendiri (canonical/share) — sesuai permalink structure tenant.
  const [withHref] = await resolvePostHrefs(tenantClient, [{
    slug:         postSlug,
    categorySlug: post.categorySlug,
    publishedAt:  post.publishedAt,
  }]);

  return {
    post, coverUrl, coverAlt, coverTitle, coverCaption,
    tenantName: tenant.name, timezone, authorName, authorAvatar, authorBio, editorName,
    tagIds, categoryId: post.categoryId, href: withHref.href,
  };
}

// ── Related Posts ─────────────────────────────────────────────────────────────

async function getRelatedPosts(
  tenantClient: ReturnType<typeof createTenantDb>,
  tenantSlug:   string,
  currentPostId: string,
  tagIds:       string[],
  categoryId:   string | null,
): Promise<{ posts: PostCardData[]; label: "Konten Terkait" | "Konten Lain" }> {
  const { db: tenantDb, schema } = tenantClient;
  const LIMIT = 5;

  type PostRow = {
    id: string; title: string; slug: string; excerpt: string | null;
    coverId: string | null; publishedAt: Date | null; categoryName: string | null;
    categorySlug: string | null;
  };

  async function resolveCovers(rows: PostRow[]): Promise<PostCardData[]> {
    const coverIds = rows.map(r => r.coverId).filter((id): id is string => id != null);
    const mediaMap = new Map<string, { path: string; variants: Record<string, string> | null }>();
    if (coverIds.length > 0) {
      const mediaRows = await tenantDb
        .select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
        .from(schema.media)
        .where(inArray(schema.media.id, coverIds));
      for (const m of mediaRows) {
        mediaMap.set(m.id, { path: m.path, variants: m.variants as Record<string, string> | null });
      }
    }
    const withHrefs = await resolvePostHrefs(tenantClient, rows);
    return withHrefs.map(r => {
      const media = r.coverId ? mediaMap.get(r.coverId) : undefined;
      const coverUrl = media ? resolveMediaUrl(tenantSlug, media.path, media.variants) : null;
      return {
        id: r.id, title: r.title, slug: r.slug, excerpt: r.excerpt,
        coverUrl, coverVariants: null, coverAlt: null, coverTitle: null,
        categoryName: r.categoryName,
        publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
        isFeatured: false,
        href: r.href,
      };
    });
  }

  const baseSelect = {
    id:           schema.posts.id,
    title:        schema.posts.title,
    slug:         schema.posts.slug,
    excerpt:      schema.posts.excerpt,
    coverId:      schema.posts.coverId,
    publishedAt:  schema.posts.publishedAt,
    categoryName: schema.postCategories.name,
    categorySlug: schema.postCategories.slug,
  };

  // Sumber 1: tag sama
  if (tagIds.length > 0) {
    const rows = await tenantDb
      .selectDistinct(baseSelect)
      .from(schema.posts)
      .innerJoin(schema.postTagPivot, eq(schema.postTagPivot.postId, schema.posts.id))
      .leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
      .where(and(
        eq(schema.posts.status, "published"),
        ne(schema.posts.id, currentPostId),
        inArray(schema.postTagPivot.tagId, tagIds),
      ))
      .orderBy(desc(schema.posts.publishedAt))
      .limit(LIMIT);

    if (rows.length > 0) {
      return { posts: await resolveCovers(rows), label: "Konten Terkait" };
    }
  }

  // Sumber 2: kategori sama
  if (categoryId) {
    const rows = await tenantDb
      .select(baseSelect)
      .from(schema.posts)
      .leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
      .where(and(
        eq(schema.posts.status, "published"),
        ne(schema.posts.id, currentPostId),
        eq(schema.posts.categoryId, categoryId),
      ))
      .orderBy(desc(schema.posts.publishedAt))
      .limit(LIMIT);

    if (rows.length > 0) {
      return { posts: await resolveCovers(rows), label: "Konten Lain" };
    }
  }

  // Sumber 3: fallback global
  const rows = await tenantDb
    .select(baseSelect)
    .from(schema.posts)
    .leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
    .where(and(
      eq(schema.posts.status, "published"),
      ne(schema.posts.id, currentPostId),
    ))
    .orderBy(desc(schema.posts.publishedAt))
    .limit(LIMIT);

  if (rows.length === 0) return { posts: [], label: "Konten Lain" };
  return { posts: await resolveCovers(rows), label: "Konten Lain" };
}

// ── Metadata ───────────────────────────────────────────────────────────────────

export async function getPostDetailMetadata(tenantSlug: string, postSlug: string): Promise<Metadata> {
  const [result, base] = await Promise.all([
    getPost(tenantSlug, postSlug),
    getTenantSeoBase(tenantSlug),
  ]);
  if (!result) return {};
  const { post, coverUrl } = result;
  return buildMetadata({
    title:          post.metaTitle || post.title,
    description:    post.metaDesc || post.excerpt || post.content,
    siteName:       base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    canonicalUrl:   `${base.baseUrl}${result.href}`,
    ogImageUrl:     coverUrl ?? base.shareImage,
    ogTitle:        post.ogTitle || undefined,
    ogDescription:  post.ogDesc  || undefined,
    ogType:         "article",
    ...(await getSeoExtras(tenantSlug, "posts", postSlug)),
  });
}

// ── View ───────────────────────────────────────────────────────────────────────

export async function PostDetailView({ tenantSlug, postSlug }: { tenantSlug: string; postSlug: string }) {
  const result = await getPost(tenantSlug, postSlug);
  if (!result) notFound();

  const tenantClient = createTenantDb(tenantSlug);

  const hdrs  = await headers();
  const ua    = hdrs.get("user-agent") ?? "";
  const isBot = /bot|crawl|spider|slurp|facebookexternalhit|twitterbot|googlebot|bingbot/i.test(ua);
  if (!isBot) {
    const rawIp = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim()
               ?? hdrs.get("x-real-ip")
               ?? "unknown";
    after(() => recordView(tenantClient, {
      slug:   tenantSlug,
      type:   "post",
      id:     result.post.id,
      ipHash: hashIp(rawIp),
    }));
  }

  const { post, coverUrl, coverAlt, coverTitle, coverCaption, tenantName, timezone, authorName, authorAvatar, authorBio, editorName, tagIds, categoryId } = result;
  const imageBaseUrl = `${process.env.MINIO_PUBLIC_URL ?? "https://minio.jalakarta.com"}/tenant-${tenantSlug}`;

  // Shell mobile — header situs disembunyikan (lihat HeaderVisibility), diganti overlay
  // back+menu di atas cover. Lihat docs/arsitektur-mobile-shell.md.
  // Dihitung SEBELUM splitPostBodySegments — dibutuhkan untuk strip prefix "/{slug}" dari
  // link internal block "Baca Juga" saat custom domain aktif (relativeBaseUrl === "").
  const [relativeBaseUrl, seoBase] = await Promise.all([
    resolveBaseUrl(tenantSlug),
    getTenantSeoBase(tenantSlug),
  ]);
  const bodySegments = splitPostBodySegments(post.content, { imageBaseUrl, tenantSlug, baseUrl: relativeBaseUrl });
  const relatedPosts = await getRelatedPosts(tenantClient, tenantSlug, post.id, tagIds, categoryId);

  // "Diperbarui" hanya bila diubah di HARI lain setelah terbit (dua objek Date selalu "tidak sama" bila dibandingkan !==)
  const dayOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: timezone });
  const wasUpdated = !!post.updatedAt && !!post.publishedAt
    && post.updatedAt > post.publishedAt && dayOf(post.updatedAt) !== dayOf(post.publishedAt);
  const fmtUpdated = (date: Date) =>
    new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);

  const navMenu  = await getPublicNavMenu(tenantClient, tenantSlug, relativeBaseUrl);
  const pageUrl  = `${seoBase.baseUrl}${result.href}`;

  // Body artikel — SAMA PERSIS dipakai di blok desktop maupun mobile, cuma urutan bagian
  // ATAS (cover/kategori/judul/meta) yang beda per breakpoint.
  const articleBody = (
    <>
      {/* Excerpt */}
      {post.excerpt && (
        <p className="text-muted-foreground text-base leading-relaxed mb-6 font-medium">
          {post.excerpt}
        </p>
      )}

      {/* Content — dipecah per segmen: HTML biasa (renderBody) diselingi galeri foto asli
          (<Gallery>, dapat lightbox popup) — lihat lib/post-body-segments.ts. Kolom SELALU 3
          (otomatis 2 kolom di mobile via GalleryGrid), tidak ada pengaturan admin. */}
      <div className="space-y-6">
        {bodySegments.map((seg, i) =>
          seg.type === "gallery" ? (
            <Gallery
              key={seg.key}
              items={seg.items}
              config={{ layout: "grid", columns: 3 }}
              param={seg.key}
            />
          ) : (
            <div
              key={i}
              className="prose prose-sm max-w-none
                [&_p]:my-3 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-3
                [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2
                [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6
                [&_li]:my-1 [&_a]:text-primary [&_a]:underline
                [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-4
                [&_blockquote]:italic [&_blockquote]:text-muted-foreground
                [&_pre]:bg-muted [&_pre]:rounded [&_pre]:p-4 [&_pre]:overflow-x-auto
                [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-sm"
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          ),
        )}
      </div>

      {/* Footer */}
      <div className="mt-12 pt-6 border-t border-border text-xs text-muted-foreground flex items-center justify-between">
        <span>Diterbitkan oleh {tenantName}</span>
        {wasUpdated && (
          <span>Diperbarui <time dateTime={post.updatedAt!.toISOString()}>{fmtUpdated(post.updatedAt!)}</time></span>
        )}
      </div>

      {/* Konten Terkait */}
      {relatedPosts.posts.length > 0 && (
        <section className="mt-12 pt-8 border-t border-border">
          <h2 className="text-lg font-semibold mb-4">{relatedPosts.label}</h2>
          <div className="space-y-4">
            {relatedPosts.posts.map(p => (
              <PostCard key={p.id} post={p} variant="list" baseUrl={relativeBaseUrl} />
            ))}
          </div>
        </section>
      )}

      <PublicButton
        href={`${relativeBaseUrl}/post`}
        variant="ghost" size="sm" iconLeft="chevron" icon="none"
        className="mt-6"
      >
        Kembali ke Blog
      </PublicButton>
    </>
  );

  return (
    <>
      <JsonLd data={[
        articleLd({
          headline: post.title, url: pageUrl, description: post.metaDesc || post.excerpt, imageUrl: coverUrl,
          publishedAt: post.publishedAt, updatedAt: post.updatedAt, authorName,
          publisher: { name: seoBase.siteName, url: seoBase.baseUrl, logoUrl: seoBase.logoUrl },
        }),
        breadcrumbLd([
          { name: seoBase.siteName, url: seoBase.baseUrl },
          { name: "Berita", url: `${seoBase.baseUrl}/post` },
          ...(post.categoryName && post.categorySlug ? [{ name: post.categoryName, url: `${seoBase.baseUrl}/post?category=${post.categorySlug}` }] : []),
          { name: post.title, url: pageUrl },
        ]),
      ]} />
      {/* ── Mobile shell — beda dari desktop, bukan cuma reflow ── */}
      <div className="md:hidden">
        <SingleFeatureImage
          src={coverUrl}
          alt={coverAlt ?? post.title}
          backHref={`${relativeBaseUrl}/post`}
          navMenu={navMenu}
          siteName={tenantName}
        />
        <div className="px-4 pt-4 space-y-3">
          {post.categoryName && <CategoryPill label={post.categoryName} />}
          <h1 className="text-2xl font-bold tracking-tight leading-tight">{post.title}</h1>
          {post.publishedAt && (
            <p className="text-sm text-muted-foreground"><time dateTime={post.publishedAt.toISOString()}>{formatPostDate(post.publishedAt, timezone)}</time></p>
          )}
          {authorName && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={authorAvatar ?? `https://www.gravatar.com/avatar/?d=mp&s=64`}
                alt={authorName}
                width={40}
                height={40}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-border"
              />
              <div>
                <p className="text-sm font-semibold leading-tight">{authorName}</p>
                <p className="text-xs text-muted-foreground">{authorBio ?? "Tim Redaksi"}</p>
              </div>
            </div>
          )}
          {editorName && (
            <p className="text-xs text-muted-foreground">Disunting oleh {editorName}</p>
          )}
          <SocialShareCard url={pageUrl} title={post.title} />
        </div>
        <div className="px-4 pt-6">{articleBody}</div>
      </div>

      {/* ── Desktop/tablet — TIDAK DIUBAH ── */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 py-10">
        <div className="flex gap-10">
          {/* Main article */}
          <article className="flex-1 min-w-0">
            {/* Breadcrumb */}
            <div className="text-xs text-muted-foreground mb-6 flex items-center gap-2">
              <a href={`${relativeBaseUrl}/post`} className="hover:text-foreground transition-colors">Postingan</a>
              <span>/</span>
              <span className="text-foreground truncate max-w-xs">{post.title}</span>
            </div>

            {/* ── Post Header ── */}
            <div className="mb-8 space-y-3">
              {/* 1. Kategori */}
              {post.categoryName && (
                <div>
                  <span className="px-2.5 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                    {post.categoryName}
                  </span>
                </div>
              )}

              {/* 2. Judul */}
              <DesktopTitle className="text-3xl font-bold tracking-tight leading-tight">{post.title}</DesktopTitle>

              {/* 3. Meta date */}
              {post.publishedAt && (
                <p className="text-sm text-muted-foreground">
                  <time dateTime={post.publishedAt.toISOString()}>{formatPostDate(post.publishedAt, timezone)}</time>
                </p>
              )}

              {/* 4. Author */}
              {authorName && (
                <div className="flex items-center gap-3 pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={authorAvatar ?? `https://www.gravatar.com/avatar/?d=mp&s=64`}
                    alt={authorName}
                    width={40}
                    height={40}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-border"
                  />
                  <div>
                    <p className="text-sm font-semibold leading-tight">{authorName}</p>
                    <p className="text-xs text-muted-foreground">{authorBio ?? "Tim Redaksi"}</p>
                  </div>
                </div>
              )}
              {editorName && (
                <p className="text-xs text-muted-foreground">Disunting oleh {editorName}</p>
              )}
            </div>

            {/* Cover */}
            {coverUrl && (
              <figure className="mb-8">
                <div className="rounded-xl overflow-hidden border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverUrl}
                    alt={coverAlt ?? post.title}
                    title={coverTitle ?? undefined}
                    className="w-full aspect-video object-cover"
                  />
                </div>
                {coverCaption && (
                  <figcaption className="mt-2 text-center text-xs text-muted-foreground italic px-2">
                    {coverCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {articleBody}
          </article>

          {/* Sidebar */}
          <div className="w-72 shrink-0 hidden lg:block">
            <WidgetArea id="default-sidebar" tenantClient={tenantClient} tenantSlug={tenantSlug} baseUrl={relativeBaseUrl} />
          </div>
        </div>
      </div>
    </>
  );
}
