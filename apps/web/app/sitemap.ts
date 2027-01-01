import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { alamatSitus } from "@/lib/alamat-situs";
import { isOwnHost } from "@/lib/is-own-host";
import { PLATFORM_PAGES } from "@/lib/platform-seo";

// Hanya halaman Jalakarta. Domain organisasi punya sitemap sendiri (dialihkan middleware).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const h = await headers();
  if (!isOwnHost(h.get("x-forwarded-host") ?? h.get("host") ?? "")) return [];
  return PLATFORM_PAGES.map((path) => ({ url: alamatSitus(path) }));
}
