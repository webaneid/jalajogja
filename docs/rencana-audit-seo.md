# Audit SEO total + rencana (2026-12-26)

Status: **audit saja, belum ada kode diubah.** Diperiksa: kode, halaman live `forbis.id` (GET), `jalakarta.com/robots.txt`,
dokumen Google Search Central. Menggantikan urutan kerja di `arsitektur-seo.md` § 7 bila disetujui.

## 1. Terbukti di halaman live (perbaiki dulu — P0)

| # | Temuan | Bukti | Perbaikan |
|---|---|---|---|
| 1 | Meta description artikel = teks platform "Super-app untuk organisasi" | 9 dari 12 sampel artikel; juga `/usaha`, `/anggota`, `/keranjang` | Cadangan dari isi artikel; default per tenant (`site_description`), bukan teks root layout |
| 2 | Nama organisasi dua kali di judul, judul halaman terpotong "…" | semua halaman dalam yang dicek | `buildTitle` + template layout tidak boleh sama-sama menambah nama |
| 3 | Halaman utilitas boleh diindeks | `/login` `/register` `/forgot-password` `/checkout` `/keranjang` = `index, follow` | `noindex` |
| 4 | Beranda ganda: `/` dan `/home` sama-sama canonical ke diri sendiri | sitemap memuat `/home` | `/home` → 301 ke `/` |
| 5 | Sitemap tidak memuat `/`, `/usaha`, `/produk`, `/post`, `/agenda`, dst | `sitemap-pages.xml` hanya 4 URL | Tambahkan beranda + arsip |
| 6 | `<html lang="en">` pada situs berbahasa Indonesia | semua halaman | `lang="id"` |
| 7 | Beranda tanpa H1; artikel/produk/usaha punya H1 dua (versi HP + desktop) | HTML live | Satu H1 per halaman |
| 8 | `og:image` diklaim 1200×630, berkas asli 1000×563; `max-image-preview:large` tidak dipasang | artikel terbaru | Ukuran jujur + pakai varian ≥1200 bila ada; pasang direktif (syarat gambar besar di Discover) |
| 9 | Sitemap dibatasi 1000 URL per jenis, dipotong diam-diam | usaha sudah 732 | Pecah sitemap |

Baik: TTFB 0,2–0,35 s; 404 benar + `noindex`; www/http dialihkan 301; canonical custom domain benar;
bot pencari dan AI tidak diblokir di `forbis.id`.

## 2. Data terstruktur (P1)

Tidak ada satu pun JSON-LD. **Sudah diketahui sejak 2026-07-26** (`arsitektur-seo.md` Gap 5) dan generatornya ada di
`lib/seo.ts` tanpa pernah dipanggil.

Kerjakan: `Organization` + `WebSite` (beranda), `BreadcrumbList`, `Article` + penulis, `Product` + `Offer`, `Event`,
`LocalBusiness` (usaha, hanya data yang memang publik).
Buang dari rencana lama: `SiteNavigationElement` dan sitelinks search box (fiturnya sudah dihentikan Google); FAQ tidak
ada di daftar fitur yang didukung.

## 3. Google produk (P2)

Indonesia termasuk negara Merchant Center (tab Shopping). Produk punya nama, gambar, harga, SKU, berat. Belum:
JSON-LD `Product`, ketersediaan di data terstruktur, merek/GTIN (ISBN buku)/kondisi, umpan produk, halaman kebijakan
pengembalian + pengiriman, peristiwa e-commerce (`view_item`, `add_to_cart`, `purchase`) — saat ini nol.

## 4. AI (GEO/AEO/AIO)

- Google: AI Overviews/AI Mode bertumpu pada SEO biasa; **tidak perlu** `llms.txt`, markup khusus, atau menulis ulang
  untuk AI. Data terstruktur tidak disyaratkan untuk fitur AI (tetap untuk rich result).
- Yang berpengaruh: konten asli dan jelas, HTML semantik, fakta mutakhir, gambar bagus.
- `jalakarta.com/robots.txt` (dikelola Cloudflare) **memblokir bot pelatihan** (GPTBot, ClaudeBot, Google-Extended, dll) →
  tenant tanpa custom domain ikut terblokir; `forbis.id` terbuka. Keputusan pemilik platform.

## 5. SXO dan lain-lain (P3)

Core Web Vitals belum diukur; banyak `<img>` tanpa lazy-load; HTML beranda 238 KB; semua halaman `no-store`;
732 halaman usaha banyak yang isinya sangat tipis (risiko dinilai konten bermutu rendah — wajibkan deskripsi minimal
atau `noindex` yang tipis); belum ada RSS (`/feed` dari WordPress lama 404).

## 6. `/settings/seo`: belum cukup

Ada: override 16 halaman statis, URL sitemap, ID pelacakan (GSC, Bing, GTM, GA4, Meta Pixel).
Belum ada: deskripsi & gambar default, data organisasi untuk schema, pemeriksaan kesehatan (halaman tanpa deskripsi /
gambar), umpan Merchant, pilihan bot AI. Isian Schema Type + JSON-LD di `SeoPanel` tidak berefek.

## 7. Belum diperiksa

Data Search Console (butuh akses pemilik), PageSpeed/Core Web Vitals, tenant lain, tampilan di perangkat.

## Sumber
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://developers.google.com/search/docs/appearance/structured-data/search-gallery
- https://developers.google.com/search/docs/appearance/structured-data/merchant-listing
- https://developers.google.com/search/docs/appearance/google-discover
- https://developers.google.com/crawling/docs/google-extended
- https://support.google.com/merchants/answer/160637
