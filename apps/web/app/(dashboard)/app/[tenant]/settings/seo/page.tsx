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
import { TrackingSettingsForm } from "@/components/settings/tracking-settings-form";
import { SeoGeneralCard } from "@/components/settings/seo-general-card";
import { SeoHealthCard } from "@/components/settings/seo-health-card";
import { getSeoHealth } from "@/lib/seo-health.server";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getSettings } from "@jalajogja/db";
import { getTrackingConfig } from "@/lib/tracking-settings.server";

export default async function SettingsSeoPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;

  const access = await getTenantAccess(slug);
  if (!access) redirect("/dashboard-redirect");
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
  const tracking = await getTrackingConfig(tenantClient);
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
    <div className="space-y-6">
      <Tabs defaultValue="kesehatan">
        <TabsList>
          <TabsTrigger value="kesehatan">Kesehatan &amp; Umum</TabsTrigger>
          <TabsTrigger value="halaman">SEO Halaman Statis</TabsTrigger>
          <TabsTrigger value="integrasi">Integrasi &amp; Pelacakan</TabsTrigger>
        </TabsList>

        <TabsContent value="kesehatan" className="space-y-6 pt-4">
          <div>
            <h2 className="text-lg font-semibold">Kesehatan &amp; Umum</h2>
            <p className="text-sm text-muted-foreground">Isian yang paling memengaruhi tampilan website di Google.</p>
          </div>
          <SeoHealthCard items={health} baseUrl={base.baseUrl} />
          <SeoGeneralCard slug={slug}
            shareImage={(seoSettings.default_og_image as string | undefined) ?? null}
            blockAiTraining={seoSettings.block_ai_training === true} />
        </TabsContent>

        <TabsContent value="halaman" className="space-y-6 pt-4">
          <div>
            <h2 className="text-lg font-semibold">SEO Halaman Statis</h2>
            <p className="text-sm text-muted-foreground">
              Kustomisasi judul, deskripsi, dan gambar bagikan untuk halaman yang tidak punya
              &quot;rumah&quot; sendiri — login, registrasi, arsip, dan direktori. Halaman yang belum
              dikustomisasi memakai judul bawaan.
            </p>
          </div>

          <SitemapUrlsCard nativeUrl={nativeSitemapUrl} yoastUrl={yoastSitemapUrl} />

          <SeoOverridesManageClient slug={slug} entries={entries} />
        </TabsContent>

        <TabsContent value="integrasi" className="space-y-6 pt-4">
          <div>
            <h2 className="text-lg font-semibold">Integrasi &amp; Pelacakan</h2>
            <p className="text-sm text-muted-foreground">
              Hubungkan website dengan Google Search Console, Google Analytics, Tag Manager, dan
              Meta Pixel. Cukup isi ID-nya — tidak perlu menempel script.
            </p>
          </div>
          <SitemapUrlsCard nativeUrl={nativeSitemapUrl} yoastUrl={yoastSitemapUrl} />
          <TrackingSettingsForm slug={slug} defaults={tracking} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
