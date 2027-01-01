import type { MetadataRoute } from "next";
import { alamatPanduan, DAFTAR_ISI, SEMUA_PANDUAN } from "@/content/dokumentasi/daftar-isi";
import { alamatSitus } from "@/lib/alamat-situs";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: alamatSitus("/dokumentasi") },
    ...DAFTAR_ISI.filter((p) => p.kelompok.length).map((p) => ({ url: alamatSitus(`/dokumentasi/${p.id}`) })),
    // "Apa itu Jalakarta?" beralamat resmi /tentang (sitemap utama)
    ...SEMUA_PANDUAN.filter((p) => p.slug !== "apa-itu-jalakarta").map((p) => ({ url: alamatSitus(alamatPanduan(p.slug)), lastModified: p.diperbarui })),
  ];
}
