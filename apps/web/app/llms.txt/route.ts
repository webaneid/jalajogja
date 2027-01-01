import { alamatSitus } from "@/lib/alamat-situs";
import { isOwnHost } from "@/lib/is-own-host";
import { PLATFORM_DESCRIPTION } from "@/lib/platform-seo";

export const dynamic = "force-dynamic";

// Ringkasan situs Jalakarta untuk mesin AI. Domain organisasi punya llms.txt sendiri (dialihkan middleware).
export function GET(req: Request) {
  if (!isOwnHost(req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "")) return new Response(null, { status: 404 });
  return new Response(`# Jalakarta

> ${PLATFORM_DESCRIPTION} Dibangun oleh Webane Indonesia bersama PC IKPM Jogjakarta dan Pojok Advertising.

## Halaman
- [Tentang Jalakarta](${alamatSitus("/tentang")}): asal-usul, arti nama, dan tujuan
- [Daftarkan organisasi](${alamatSitus("/daftar")}): untuk PC IKPM, forum, dan marhalah
- [Dokumentasi](${alamatSitus("/dokumentasi")}): panduan anggota, pengurus, dan produsen
- [Syarat Layanan](${alamatSitus("/syarat")})
- [Kebijakan Privasi](${alamatSitus("/privasi")})
`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
