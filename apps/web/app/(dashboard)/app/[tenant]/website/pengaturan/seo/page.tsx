import { redirect } from "next/navigation";
import { canManageUsers } from "@/lib/permissions";
import { createTenantDb } from "@jalajogja/db";
import { inArray } from "drizzle-orm";
import { getTenantAccess } from "@/lib/tenant";
import { resolveMediaUrl } from "@/lib/minio";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { officerSeoKey, SEO_PAGE_KEYS, type SeoPageKeyEntry } from "@/lib/seo-page-keys";
import { listTerms } from "@/lib/officer-term.server";
import { termPathSlugs } from "@/lib/officer-term";
import { SeoOverridesManageClient } from "@/components/settings/seo-overrides-manage-client";
import { SitemapUrlsCard } from "@/components/settings/sitemap-urls-card";
import { SeoGeneralCard } from "@/components/settings/seo-general-card";
import { SeoHealthCard } from "@/components/settings/seo-health-card";
import { getSeoHealth } from "@/lib/seo-health.server";
import { SectionCard } from "@/components/website/settings/section-card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getSettings } from "@jalajogja/db";

export default async function WebsiteSeoPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageUsers(access.tenantUser)) {
    return <p className="text-sm text-muted-foreground">Pengaturan SEO hanya bisa dibuka oleh pemilik atau ketua.</p>;
  }

  // Sama persis sumber baseUrl yang dipakai Route Handler sitemap sendiri
  // (lib/sitemap-builder.server.ts) — absolut, custom-domain-aware.
  const base = await getTenantSeoBase(slug);
  const nativeSitemapUrl = `${base.baseUrl}/sitemap.xml`;
  const yoastSitemapUrl  = `${base.baseUrl}/sitemap_index.xml`;

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;
  const seoSettings = await getSettings(tenantClient, "seo");
  const health = await getSeoHealth(slug, access.tenant.id);

  const rows = await tenantDb
    .select({
      pageKey:       schema.seoPageOverrides.pageKey,
      metaTitle:     schema.seoPageOverrides.metaTitle,
      metaDesc:      schema.seoPageOverrides.metaDesc,
      ogTitle:       schema.seoPageOverrides.ogTitle,
      ogDescription: schema.seoPageOverrides.ogDescription,
      ogImageId:     schema.seoPageOverrides.ogImageId,
      robots:        schema.seoPageOverrides.robots,
    })
    .from(schema.seoPageOverrides);

  const imageIds = [...new Set(rows.map(r => r.ogImageId).filter((v): v is string => !!v))];
  const imageMap = new Map<string, string>();
  if (imageIds.length > 0) {
    const media = await tenantDb
      .select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
      .from(schema.media)
      .where(inArray(schema.media.id, imageIds));
    for (const m of media) {
      const variants = m.variants as Record<string, string> | null;
      imageMap.set(m.id, resolveMediaUrl(slug, m.path, variants));
    }
  }

  const overrideByKey = new Map(rows.map(r => [r.pageKey, r]));

  // Susunan pengurus: satu entri per periode terbit, supaya judul tiap masa jabatan tetap berbeda
  const officerPages: SeoPageKeyEntry[] = termPathSlugs((await listTerms(createTenantDb(slug))).filter((t) => t.status !== "draft"))
    .map((t) => ({ key: officerSeoKey(t.id), label: `Susunan Pengurus ${t.path}`, group: "Organisasi", path: (s) => `/${s}/susunan-pengurus/${t.path}` }));

  const entries = [...SEO_PAGE_KEYS, ...officerPages].map(def => {
    const row = overrideByKey.get(def.key);
    return {
      key:   def.key,
      label: def.label,
      group: def.group,
      path:  def.path(slug),
      override: row
        ? {
            metaTitle:     row.metaTitle,
            metaDesc:      row.metaDesc,
            ogTitle:       row.ogTitle,
            ogDescription: row.ogDescription,
            ogImageId:     row.ogImageId,
            ogImageUrl:    row.ogImageId ? (imageMap.get(row.ogImageId) ?? null) : null,
            robots:        row.robots,
          }
        : null,
    };
  });

  return (
    <Tabs defaultValue="kesehatan">
      <TabsList>
        <TabsTrigger value="kesehatan">Kesehatan &amp; umum</TabsTrigger>
        <TabsTrigger value="halaman">Judul per halaman</TabsTrigger>
      </TabsList>

      <TabsContent value="kesehatan" className="space-y-6 pt-4">
        <SectionCard title="Kesehatan SEO" description="Isian yang paling memengaruhi tampilan website di Google.">
          <SeoHealthCard items={health} baseUrl={base.baseUrl} />
        </SectionCard>
        <SectionCard title="Pengaturan umum">
          <SeoGeneralCard slug={slug}
            shareImage={(seoSettings.default_og_image as string | undefined) ?? null}
            blockAiTraining={seoSettings.block_ai_training === true} />
        </SectionCard>
      </TabsContent>

      <TabsContent value="halaman" className="space-y-6 pt-4">
        <SitemapUrlsCard nativeUrl={nativeSitemapUrl} yoastUrl={yoastSitemapUrl} />
        <SectionCard title="Judul per halaman"
          description="Judul, deskripsi, dan gambar bagikan untuk halaman bawaan (masuk, daftar, arsip, direktori). Yang tidak diubah memakai judul bawaan.">
          <SeoOverridesManageClient slug={slug} entries={entries} />
        </SectionCard>
      </TabsContent>
    </Tabs>
  );
}
