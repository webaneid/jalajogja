import { alamatSitus } from "@/lib/alamat-situs";
import type { Ld } from "@/lib/structured-data";

/** Halaman situs Jalakarta yang boleh masuk mesin pencari. Website tenant TIDAK di sini. */
export const PLATFORM_PAGES = ["/", "/tentang", "/daftar", "/syarat", "/privasi"];

export const PLATFORM_DESCRIPTION =
  "Jalakarta adalah aplikasi untuk organisasi dalam keluarga besar IKPM Gontor: data anggota, kepengurusan, website, surat, keuangan, donasi, acara, dan toko.";

export const platformOrganization = (name: string, logoUrl: string | null): Ld => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${alamatSitus("")}/#organisasi`,
  name,
  url: alamatSitus("/"),
  description: PLATFORM_DESCRIPTION,
  ...(logoUrl && { logo: logoUrl }),
  parentOrganization: { "@type": "Organization", name: "Webane Indonesia" },
});

export const platformWebsite = (name: string): Ld => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name,
  url: alamatSitus("/"),
  inLanguage: "id-ID",
  publisher: { "@id": `${alamatSitus("")}/#organisasi` },
});
