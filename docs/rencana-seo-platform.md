# SEO dan pelacakan situs Jalakarta (bukan tenant)

Tanggal: 2027-01-02. Status: dikerjakan.

## Tujuan
Orang yang mencari "Jalakarta" mendapat keterangan resmi dari jalakarta.com, dan pemilik bisa memverifikasi serta
mengukur situs Jalakarta di Google dan Bing.

## Batas (keputusan user)
Analytics dan sitemap Jalakarta **hanya halaman Jalakarta**. Website dan tulisan tenant tidak ikut; tiap tenant punya
isian sendiri (`arsitektur-seo.md` § 3).

## Isi
- Halaman `/tentang`, dari isi panduan "Apa itu Jalakarta?" (satu sumber). Panduannya menunjuk `/tentang` sebagai canonical.
- `sitemap.xml` platform: `/`, `/tentang`, `/daftar`, `/syarat`, `/privasi`. Dokumentasi tetap sitemap sendiri.
- Judul, deskripsi, canonical per halaman; data terstruktur Organization, WebSite, AboutPage; `llms.txt`.
- Search Console, Bing, Tag Manager, GA4 diisi di `/platform/settings` (validasi `lib/tracking-ids.ts`).
  Meta Pixel tidak dipakai untuk platform.
- Skrip hanya di halaman publik yang terdaftar (`/`, `/tentang`, `/daftar`, `/masuk`, `/syarat`, `/privasi`,
  `/dokumentasi/*`): halaman bertoken (verifikasi, lanjut daftar, atur ulang sandi) tidak pernah. Saat pindah ke halaman
  lain tanpa muat ulang, GA4 dimatikan (`ga-disable`). Tag Manager tidak bisa dimatikan begitu: jangan pasang pemicu
  "History Change" di container platform.
- Kebijakan Privasi menyebut analitik pada situs Jalakarta (versi 2027-01-02).
- Migration **0140** (`platform_settings.tracking`) wajib sebelum kode.

## Di luar kode (pemilik)
Search Console dan Bing Webmaster (daftarkan, kirim kedua sitemap), keputusan pemblokiran bot AI di Cloudflare, dan
tautan dari situs lain.
