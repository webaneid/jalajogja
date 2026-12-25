import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbLd, collectionLd } from "@/lib/structured-data";
import { getTenantSeoBase } from "@/lib/tenant-seo";

/** Data terstruktur halaman arsip (daftar berita, agenda, produk, dst.) — hanya identitas tenant ini. */
export async function ArchiveLd({ slug, path, name }: { slug: string; path: string; name: string }) {
  const base = await getTenantSeoBase(slug);
  const url = `${base.baseUrl}${path}`;
  return (
    <JsonLd data={[
      collectionLd({ name, url, description: base.description ?? undefined, siteUrl: base.baseUrl }),
      breadcrumbLd([{ name: base.siteName, url: base.baseUrl }, { name, url }]),
    ]} />
  );
}
