import type { MetadataRoute } from "next";
import { alamatPanduan, SEMUA_PANDUAN } from "@/content/dokumentasi/daftar-isi";
import { alamatSitus } from "@/lib/alamat-situs";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: alamatSitus("/dokumentasi") },
    ...SEMUA_PANDUAN.map((p) => ({ url: alamatSitus(alamatPanduan(p.slug)), lastModified: p.diperbarui })),
  ];
}
