import { canWrite } from "@/lib/permissions";
import { getTenantAccess } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { PageForm } from "@/components/website/page-form";
import type { SeoValues } from "@/components/seo/seo-panel";

const DEFAULT_SEO: SeoValues = {
  metaTitle:      "",
  metaDesc:       "",
  focusKeyword:   "",
  ogTitle:        "",
  ogDescription:  "",
  ogImageId:      null,
  ogImageUrl:     null,
  twitterCard:    "summary",
  canonicalUrl:   "",
  robots:         "index,follow",
  schemaType:     "WebPage",
  structuredData: "",
};

export default async function PagesNewPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canWrite(access.tenantUser, "website")) redirect(`/app/${slug}/dashboard`);

  return (
    <PageForm
      slug={slug}
      pageId={null}
      initialData={{
        title:    "",
        pageSlug: "",
        content:  null,
        coverId:  null,
        coverUrl: null,
        status:   "draft",
        order:    0,
        template: "default",
        seo:      DEFAULT_SEO,
      }}
    />
  );
}
