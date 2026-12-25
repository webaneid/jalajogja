import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationLd, websiteLd } from "@/lib/structured-data";
import { getTenantOrgInfo } from "@/lib/structured-data.server";
import { and, eq } from "drizzle-orm";
import { createTenantDb, db, tenants, getSettings } from "@jalajogja/db";
import { publicUrl } from "@/lib/minio";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { DefaultTemplate } from "@/components/website/public/default-template";
import { LandingTemplate } from "@/components/website/public/landing-template";
import { ContactTemplate } from "@/components/website/public/contact-template";
import { LinktreeTemplate } from "@/components/website/public/linktree-template";
import { parseLandingBody, parseContactBody, parseLinktreeBody } from "@/lib/page-templates";
import type { Metadata } from "next";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { isActiveTenant } from "@/lib/tenant-active";

export const revalidate = 60;

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const [base, websiteSettings] = await Promise.all([
    getTenantSeoBase(slug),
    getSettings(createTenantDb(slug), "website"),
  ]);

  const homepageSlug = (websiteSettings.homepage_slug as string | undefined) ?? "";

  // Ambil SEO fields dari page yang dipilih sebagai homepage
  let page: {
    metaTitle: string | null;
    metaDesc:  string | null;
    ogTitle:   string | null;
    ogDescription: string | null;
    ogImageId: string | null;
  } | undefined;

  if (homepageSlug) {
    const tenantClient             = createTenantDb(slug);
    const { db: tenantDb, schema } = tenantClient;
    const rows = await tenantDb
      .select({
        metaTitle:     schema.pages.metaTitle,
        metaDesc:      schema.pages.metaDesc,
        ogTitle:       schema.pages.ogTitle,
        ogDescription: schema.pages.ogDescription,
        ogImageId:     schema.pages.ogImageId,
      })
      .from(schema.pages)
      .where(and(eq(schema.pages.slug, homepageSlug), eq(schema.pages.status, "published"))) // draft tidak boleh bocor
      .limit(1);
    page = rows[0];
  }

  // Resolve OG image URL jika ada ogImageId di page
  let ogImageUrl = base.shareImage;
  if (page?.ogImageId) {
    const tenantClient             = createTenantDb(slug);
    const { db: tenantDb, schema } = tenantClient;
    const [media] = await tenantDb
      .select({ path: schema.media.path })
      .from(schema.media)
      .where(eq(schema.media.id, page.ogImageId))
      .limit(1);
    if (media) ogImageUrl = publicUrl(slug, media.path);
  }

  return buildMetadata({
    title:          page?.metaTitle || base.tagline || base.siteName,
    description:    page?.metaDesc,
    siteName:       base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    canonicalUrl:   base.baseUrl,
    ogImageUrl,
    ogTitle:        page?.ogTitle       || undefined,
    ogDescription:  page?.ogDescription || undefined,
  });
}

async function HomeContent({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);

  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (!tenant?.isActive) notFound();

  const tenantClient             = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  // Baca homepage_slug dari settings
  const websiteSettings = await getSettings(tenantClient, "website");
  const homepageSlug    = (websiteSettings.homepage_slug as string | undefined) ?? "";

  // Fallback: tidak ada homepage → tampilkan placeholder
  if (!homepageSlug) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-bold">{tenant.name}</h1>
        <p className="text-muted-foreground">
          Website sedang dipersiapkan. Silakan atur halaman beranda di{" "}
          <strong>Pengaturan → Website</strong>.
        </p>
      </div>
    );
  }

  const [page] = await tenantDb
    .select({
      id:        schema.pages.id,
      title:     schema.pages.title,
      content:   schema.pages.content,
      template:  schema.pages.template,
      status:    schema.pages.status,
      coverId:   schema.pages.coverId,
      updatedAt: schema.pages.updatedAt,
      metaTitle: schema.pages.metaTitle,
      metaDesc:  schema.pages.metaDesc,
    })
    .from(schema.pages)
    .where(eq(schema.pages.slug, homepageSlug))
    .limit(1);

  if (!page || page.status !== "published") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-bold">{tenant.name}</h1>
        <p className="text-muted-foreground">Halaman beranda belum tersedia.</p>
      </div>
    );
  }

  if (page.template === "landing") {
    const body = parseLandingBody(page.content);
    // Hero berjudul sudah mencetak H1; tambahkan H1 tersembunyi hanya bila tidak ada
    const hasHeroTitle = body.sections.some((s) => s.type === "hero" && !!(s.data as { title?: string }).title);
    return (
      <>
      {!hasHeroTitle && <h1 className="sr-only">{tenant.name}</h1>}
      <LandingTemplate
        body={body}
        tenantSlug={slug}
        tenantClient={tenantClient}
        baseUrl={baseUrl}
      />
      </>
    );
  }

  if (page.template === "contact") {
    const generalSettings = await getSettings(tenantClient, "contact");
    return (
      <ContactTemplate
        tenantSlug={slug}
        pageId={page.id}
        title={page.title}
        body={parseContactBody(page.content)}
        settings={generalSettings as Parameters<typeof ContactTemplate>[0]["settings"]}
      />
    );
  }

  if (page.template === "linktree") {
    return (
      <LinktreeTemplate
        title={page.title}
        body={parseLinktreeBody(page.content)}
        orgName={tenant.name}
      />
    );
  }

  // default + about
  let coverUrl: string | null = null;
  if (page.coverId) {
    const [media] = await tenantDb
      .select({ path: schema.media.path })
      .from(schema.media)
      .where(eq(schema.media.id, page.coverId))
      .limit(1);
    coverUrl = media ? publicUrl(slug, media.path) : null;
  }

  return (
    <DefaultTemplate
      title={page.title}
      content={page.content}
      coverUrl={coverUrl}
      updatedAt={page.updatedAt}
      tenantSlug={slug}
      baseUrl={baseUrl}
    />
  );
}

/** Beranda + profil organisasi (schema.org) milik tenant. */
export default async function PublicHomePage({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  const content = await HomeContent({ params }); // notFound() untuk tenant tidak aktif terjadi di sini
  const org = await getTenantOrgInfo(slug);
  return (
    <>
      <JsonLd data={[organizationLd(org), websiteLd(org)]} />
      {content}
    </>
  );
}
