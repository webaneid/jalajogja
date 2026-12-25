import { and, desc, eq, sql, type AnyColumn } from "drizzle-orm";
import { createTenantDb, db, getSettings, producerActiveSql, sinergiPrograms, tenants } from "@jalajogja/db";
import { isActiveTenant } from "@/lib/tenant-active";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { resolvePostHrefs } from "@/lib/post-permalink.server";
import { getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";

// /llms.txt (llmstxt.org) — ringkasan situs tenant untuk layanan AI. Isinya HANYA judul + tautan konten yang
// sudah publik dan boleh diindeks (aturan sama dengan sitemap). Tanpa data pribadi anggota.
const PER_SECTION = 50;

const notNoindex = (column: AnyColumn) => sql`coalesce(${column}, 'index,follow') not like 'noindex%'`;
// Judul tidak boleh memecah susunan Markdown
const clean = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/[[\]<>]/g, "").trim();

export async function GET(_req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return new Response("Not Found", { status: 404 });

  const base = await getTenantSeoBase(slug);
  const client = createTenantDb(slug);
  const { db: tdb, schema } = client;

  const [posts, pages, products, events, campaigns, programs, website, modules] = await Promise.all([
    tdb.select({ slug: schema.posts.slug, title: schema.posts.title, publishedAt: schema.posts.publishedAt, categorySlug: schema.postCategories.slug })
      .from(schema.posts).leftJoin(schema.postCategories, eq(schema.postCategories.id, schema.posts.categoryId))
      .where(and(eq(schema.posts.status, "published"), notNoindex(schema.posts.robots)))
      .orderBy(desc(schema.posts.publishedAt)).limit(PER_SECTION),
    tdb.select({ slug: schema.pages.slug, title: schema.pages.title }).from(schema.pages)
      .where(and(eq(schema.pages.status, "published"), notNoindex(schema.pages.robots))).limit(PER_SECTION),
    tdb.select({ slug: schema.products.slug, title: schema.products.name }).from(schema.products)
      .where(and(eq(schema.products.status, "active"), producerActiveSql(schema), notNoindex(schema.products.robots)))
      .orderBy(desc(schema.products.updatedAt)).limit(PER_SECTION),
    tdb.select({ slug: schema.events.slug, title: schema.events.title }).from(schema.events)
      .where(and(eq(schema.events.status, "published"), notNoindex(schema.events.robots)))
      .orderBy(desc(schema.events.startsAt)).limit(PER_SECTION),
    tdb.select({ slug: schema.campaigns.slug, title: schema.campaigns.title }).from(schema.campaigns)
      .where(and(eq(schema.campaigns.status, "active"), notNoindex(schema.campaigns.robots)))
      .orderBy(desc(schema.campaigns.updatedAt)).limit(PER_SECTION),
    db.select({ slug: sinergiPrograms.slug, title: sinergiPrograms.title }).from(sinergiPrograms)
      .innerJoin(tenants, eq(tenants.id, sinergiPrograms.tenantId))
      .where(and(eq(tenants.slug, slug), eq(sinergiPrograms.status, "published"),
        sql`coalesce(${sinergiPrograms.seo}->>'robots', 'index,follow') not like 'noindex%'`)).limit(PER_SECTION),
    getSettings(client, "website"),
    getEnabledEkosistemModules(client),
  ]);

  const link = (title: string, path: string) => `- [${clean(title)}](${base.baseUrl}${path})`;
  const section = (heading: string, lines: string[]) => (lines.length ? `\n## ${heading}\n\n${lines.join("\n")}\n` : "");
  const summary = clean(base.description || base.tagline || "");

  const body = `# ${clean(base.siteName)}\n`
    + (summary ? `\n> ${summary}\n` : "")
    + section("Halaman utama", [
      link("Beranda", ""), link("Berita", "/post"), link("Agenda", "/agenda"), link("Produk", "/produk"),
      link("Donasi", "/campaign"), link("Direktori anggota", "/anggota"),
      ...(modules.usaha ? [link("Direktori usaha", "/usaha")] : []),
      ...(modules.pesantren ? [link("Direktori pesantren", "/pesantren")] : []),
      ...(modules.profesional ? [link("Direktori profesional", "/profesional")] : []),
    ])
    + section("Tentang", pages.filter((p) => p.slug !== website.homepage_slug).map((p) => link(p.title, `/${p.slug}`)))
    + section("Program", programs.map((p) => link(p.title, `/${p.slug}`)))
    + section("Berita terbaru", (await resolvePostHrefs(client, posts)).map((p) => link(p.title, p.href)))
    + section("Agenda", events.map((e) => link(e.title, `/agenda/${e.slug}`)))
    + section("Produk", products.map((p) => link(p.title, `/produk/${p.slug}`)))
    + section("Donasi", campaigns.map((c) => link(c.title, `/campaign/${c.slug}`)));

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
