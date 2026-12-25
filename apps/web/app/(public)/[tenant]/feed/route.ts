import { desc, eq, and, sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { isActiveTenant } from "@/lib/tenant-active";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { resolvePostHrefs } from "@/lib/post-permalink.server";
import { tiptapToPlainText, truncateForSeo } from "@/lib/seo";

// RSS 2.0 berita tenant (juga menggantikan alamat /feed situs WordPress lama) — docs/rencana-audit-seo.md § 9 tahap 4.
const x = (s: string) => s
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(_req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return new Response("Not Found", { status: 404 });

  const base = await getTenantSeoBase(slug);
  const client = createTenantDb(slug);
  const { db, schema } = client;
  const rows = await db
    .select({
      slug: schema.posts.slug, title: schema.posts.title, excerpt: schema.posts.excerpt, content: schema.posts.content,
      publishedAt: schema.posts.publishedAt, categorySlug: schema.postCategories.slug,
    })
    .from(schema.posts)
    .leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
    .where(and(eq(schema.posts.status, "published"), sql`coalesce(${schema.posts.robots}, 'index,follow') not like 'noindex%'`))
    .orderBy(desc(schema.posts.publishedAt))
    .limit(30);

  const items = (await resolvePostHrefs(client, rows)).map((r) => {
    const link = x(`${base.baseUrl}${r.href}`);
    const summary = truncateForSeo(tiptapToPlainText(r.excerpt || r.content), 300);
    const date = r.publishedAt ? `<pubDate>${new Date(r.publishedAt).toUTCString()}</pubDate>` : "";
    return `<item><title>${x(r.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>${date}<description>${x(summary)}</description></item>`;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(base.siteName)}</title>`
    + `<link>${x(base.baseUrl)}</link><description>${x(base.description || base.siteName)}</description><language>id</language>${items}</channel></rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900, stale-while-revalidate=3600" },
  });
}
