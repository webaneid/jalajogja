import { redirect, notFound } from "next/navigation";
import { headers }       from "next/headers";
import { auth }          from "@/lib/auth";
import { db, tenants, createTenantDb } from "@jalajogja/db";
import { eq }            from "drizzle-orm";
import { RegisterForm }  from "./register-form";
import { resolveOrgLabels } from "@/lib/tenant-org-label";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { getPageSeoOverride } from "@/lib/get-page-seo-override";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { isActiveTenant } from "@/lib/tenant-active";
import { adminWhatsapp } from "@/lib/account-exists.server";

type Params = Promise<{ tenant: string }>;

// SEO Fase 3 (docs/arsitektur-seo.md § 3.3) — sebelumnya halaman ini tidak punya
// generateMetadata sama sekali.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  const override = await getPageSeoOverride(createTenantDb(slug), slug, "register");
  return buildMetadata({
    title:         override?.metaTitle || "Daftar",
    description:   override?.metaDesc || undefined,
    ogTitle:       override?.ogTitle || undefined,
    ogDescription: override?.ogDescription || undefined,
    siteName:      base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    ogImageUrl:    override?.ogImageUrl || base.shareImage,
    canonicalUrl:  `${base.baseUrl}/register`,
    robots:        "noindex,follow",
  });
}

export default async function RegisterPage({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) notFound();

  // Jika sudah login → langsung ke akun
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user) {
    redirect(`/${slug}/akun`);
  }

  const [tenant] = await db
    .select({
      name:           tenants.name,
      tenantType:     tenants.tenantType,
      marhalahYear:   tenants.marhalahYear,
      marhalahPeriod: tenants.marhalahPeriod,
    })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  const orgLabels = resolveOrgLabels({
    name:           tenant?.name ?? "IKPM Gontor",
    tenantType:     (tenant?.tenantType as "cabang" | "marhalah" | "forum" | "pusat") ?? "cabang",
    marhalahYear:   tenant?.marhalahYear ?? null,
    marhalahPeriod: (tenant?.marhalahPeriod as "awal" | "akhir" | null) ?? null,
  });

  return <RegisterForm adminWa={await adminWhatsapp(slug)} slug={slug} orgName={tenant?.name} orgLabels={orgLabels} />;
}
