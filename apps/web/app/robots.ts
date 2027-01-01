import type { MetadataRoute } from "next";
import { alamatSitus } from "@/lib/alamat-situs";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: alamatSitus("/dokumentasi/sitemap.xml"),
  };
}
