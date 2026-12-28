import { createTenantDb } from "@jalajogja/db";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { getPageSeoOverride } from "@/lib/get-page-seo-override";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { ResetPasswordForm } from "./reset-password-form";
import { notFound } from "next/navigation";
import { isActiveTenant } from "@/lib/tenant-active";

type Params = Promise<{ tenant: string }>;

// SEO Fase 3 (docs/arsitektur-seo.md § 3.3) — halaman ini sebelumnya "use client" murni,
// generateMetadata TIDAK BISA di-export dari Client Component. Logic form dipindah ke
// reset-password-form.tsx, page.tsx ini jadi Server Component wrapper.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  const override = await getPageSeoOverride(createTenantDb(slug), slug, "reset-password");
  const meta = buildMetadata({
    title:         override?.metaTitle || "Reset Password",
    description:   override?.metaDesc || undefined,
    ogTitle:       override?.ogTitle || undefined,
    ogDescription: override?.ogDescription || undefined,
    siteName:      base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    ogImageUrl:    override?.ogImageUrl || base.shareImage,
    canonicalUrl:  `${base.baseUrl}/reset-password`,
    robots:        "noindex,follow",
  });
  return { ...meta, referrer: "no-referrer" };   // alamat halaman ini memuat token
}

export default async function ResetPasswordPage({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  return <ResetPasswordForm slug={slug} />;
}
