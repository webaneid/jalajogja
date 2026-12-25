import { createTenantDb } from "@jalajogja/db";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { getPageSeoOverride } from "@/lib/get-page-seo-override";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { ForgotPasswordForm } from "./forgot-password-form";
import { notFound } from "next/navigation";
import { isActiveTenant } from "@/lib/tenant-active";

type Params = Promise<{ tenant: string }>;

// SEO Fase 3 (docs/arsitektur-seo.md § 3.3) — halaman ini sebelumnya "use client" murni,
// generateMetadata TIDAK BISA di-export dari Client Component. Logic form dipindah ke
// forgot-password-form.tsx, page.tsx ini jadi Server Component wrapper.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  const override = await getPageSeoOverride(createTenantDb(slug), slug, "forgot-password");
  return buildMetadata({
    title:         override?.metaTitle || "Lupa Password",
    description:   override?.metaDesc || undefined,
    ogTitle:       override?.ogTitle || undefined,
    ogDescription: override?.ogDescription || undefined,
    siteName:      base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    ogImageUrl:    override?.ogImageUrl || base.shareImage,
    canonicalUrl:  `${base.baseUrl}/forgot-password`,
    robots:        "noindex,follow",
  });
}

export default async function ForgotPasswordPage({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  return <ForgotPasswordForm slug={slug} />;
}
