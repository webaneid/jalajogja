import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { alamatSitus } from "@/lib/alamat-situs";
import { isOwnHost } from "@/lib/is-own-host";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  // Domain milik organisasi tidak boleh menyebut alamat platform
  const platform = isOwnHost(h.get("x-forwarded-host") ?? h.get("host") ?? "");
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(platform && { sitemap: [alamatSitus("/sitemap.xml"), alamatSitus("/dokumentasi/sitemap.xml")] }),
  };
}
