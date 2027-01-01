import type { MetadataRoute } from "next";
import { alamatPanduan, DAFTAR_ISI, SEMUA_PANDUAN } from "@/content/dokumentasi/daftar-isi";
import { alamatSitus } from "@/lib/alamat-situs";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: alamatSitus("/dokumentasi") },
    ...DAFTAR_ISI.filter((p) => p.kelompok.length).map((p) => ({ url: alamatSitus(`/dokumentasi/${p.id}`) })),
    ...SEMUA_PANDUAN.map((p) => ({ url: alamatSitus(alamatPanduan(p.slug)), lastModified: p.diperbarui })),
  ];
}
