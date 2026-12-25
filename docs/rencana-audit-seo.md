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

## 8. Tahap 1 — dikerjakan 2026-12-26 (lokal, belum push/deploy)

**Aturan dari pemilik (mengikat): halaman tenant hanya memakai informasi milik tenant — tidak ada nama, teks, atau ikon platform.**

- Cadangan deskripsi: isian SEO → ringkasan/isi konten → "Judul — Deskripsi Singkat" → "Judul — nama tenant"
  (`resolveDescription`, `lib/seo.ts`). `siteDescription` wajib di `buildMetadata` sehingga lupa mengisi = gagal type-check.
- Root layout tidak lagi punya deskripsi platform; `lang="id"`. Layout tenant memberi deskripsi + `siteName` sendiri.
- Atribusi platform dihapus dari 4 footer, linktree, dokumen, verifikasi surat, undangan.
- Tanpa favicon/logo: ikon polos warna tema (bukan ikon platform).
- Judul: nama tenant sekali, judul konten tidak dipotong (nama tenant dilepas bila > 70 karakter).
- `noindex`: login, daftar, lupa/reset kata sandi, checkout, keranjang, akun, undangan, tanda tangan, verifikasi, gabung.
- `/{slug-beranda}` → 308 ke `/`; sitemap halaman kini memuat beranda + arsip; batas per berkas 5000.
- `max-image-preview:large`; ukuran `og:image` palsu 1200×630 tidak lagi dicantumkan.
- Beranda landing tanpa hero berjudul diberi H1 tersembunyi.

Koreksi audit § 1: H1 dobel (versi HP + desktop) **tidak diubah** — hanya satu yang tampil per layar dan Google
membolehkan lebih dari satu H1. Gambar share tetap seukuran berkas unggahan (unggah ≥1200 px untuk Discover).

Belum: override SEO lama yang sudah disimpan admin tetap dipakai apa adanya (kecuali `robots` di halaman utilitas).
Teks non-SEO di luar halaman tenant (admin `/app`, komentar berkas ekspor WordPress, `From` email cadangan bila
`SMTP_FROM` kosong) tidak disentuh.

## 9. Rencana tahap 2–6 (disetujui "selesaikan semua", 2026-12-26) — tanpa push sampai teruji

| Tahap | Isi |
|---|---|
| 2 | JSON-LD otomatis: `Organization`+`WebSite` (beranda), `BreadcrumbList`, `Article`+penulis, `Product`+`Offer`, `Event`, `LocalBusiness` (usaha, data publik saja). Satu komponen render yang meng-escape `<`. Isian SeoPanel yang selama ini diabaikan (canonical, robots, gambar OG, twitter card) dipatuhi; sitemap membuang konten `noindex`. |
| 3 | Google produk: kolom merek / GTIN-ISBN / kondisi (migration 0115), umpan `/{slug}/product-feed.xml`, peristiwa `view_item`, `add_to_cart`, `begin_checkout`, `purchase` (hanya bila tenant mengisi ID pelacakan). |
| 4 | RSS `/{slug}/feed` (dan `/feed` di custom domain); pilihan per tenant izinkan/tolak bot pelatihan AI di `robots.txt`. |
| 5 | Halaman usaha tipis (deskripsi < 30 karakter) `noindex` + keluar sitemap; lazy-load gambar di kartu publik. |
| 6 | `/settings/seo`: gambar share default, pemeriksaan kesehatan (deskripsi singkat kosong, logo, konten tanpa deskripsi/gambar), tautan umpan produk + RSS. |

Keputusan yang diambil pelaksana (bisa dibatalkan):
- Isian "Schema Type / JSON-LD" di SeoPanel **disembunyikan**: schema dibuat otomatis; JSON ketikan bebas = risiko suntikan.
- Bot AI: default tetap diizinkan (perilaku sekarang).
- **Tidak** dibuat: `llms.txt` (tidak dipakai Google), teks kebijakan retur/pengiriman (harus dari pemilik toko),
  perubahan cache halaman (halaman memuat data per pengunjung).

Di luar kode (pemilik): robots Cloudflare di `jalakarta.com`, akun Merchant Center, Search Console, halaman kebijakan
retur, ukur PageSpeed setelah deploy.

## 10. Tahap 2–6 selesai + audit keamanan (2026-12-26) — commit lokal, BELUM push

Semua tahap di § 9 dibuat. Uji: type-check, build, `scripts/smoke-seo.ts` (18 aturan), smoke produk produsen + sinergi,
server lokal (RSS, robots, umpan, JSON-LD), dan aksi `saveSeoGeneralAction` dengan akun uji sementara
(bukan pengurus / bendahara ditolak; ketua tersimpan). Media sosial organisasi dipakai di `sameAs` dan `twitter:site`.

Audit `security-auditor`: 0 Critical, 1 High, 3 Medium, 4 Low.

Diperbaiki:
- Metadata `usaha|pesantren|profesional/[id]` membocorkan data tenant lain di isi respons 404 (terbukti: nama muncul
  4–7×, sekarang 0) → satu pintu `lib/directory-meta.server.ts`.
- Umpan produk N+1 query → query dikumpulkan, cache per tenant 1 jam, batas 5000 item.
- Metadata beranda memakai halaman draft.
- Pelacak tidak lagi dimuat di halaman bertoken (sign, verify, verifikasi, invite, reset-password).

Daftar terbuka dari audit diselesaikan di § 11.

## 11. Sisa temuan dibereskan (2026-12-26, keputusan pemilik: "jangan ada yang tersisa")

| Temuan | Penyelesaian |
|---|---|
| GTM tenant di origin bersama (High) | GTM hanya dipasang di domain milik tenant. GA4 + Pixel tetap di semua alamat. |
| Tautan daring publik | Halaman event: hanya peserta `confirmed`/`attended`. Tamu: lewat notifikasi pendaftaran/pengingat (`{{location}}`), tagihan lunas, dan layar sukses tiket gratis. Template notifikasi kustom tanpa `{{location}}` tidak memuatnya. |
| Alamat tagihan ke pelacak | GA4 memakai alamat samaran; Pixel tidak dimuat, pembelian dikirim lewat gambar tanpa referrer. Menuju tagihan = muat halaman penuh. GTM (domain sendiri) tetap memuat: milik tenant sendiri. Kembali ke tagihan lewat tombol "back" setelah navigasi klien tidak tercakup. |
| Hash email di URL Gravatar (post, profil anggota) | Dihapus; tanpa foto = avatar umum. |
| Pengaturan SEO terlihat semua pengurus | Hanya owner/ketua. |
| Media sosial pesantren/profesional belum dipakai | JSON-LD `EducationalOrganization` dan `Person` dengan `sameAs` (hanya data publik). |

**Bug ditemukan saat uji:** Meta Pixel tidak pernah terpasang sejak fitur pelacakan dibuat — ID angka semua dibaca
sebagai `number` lalu dibuang (16 digit juga berubah nilai). Kini dibaca sebagai teks (`lib/tracking-settings.server.ts`).

Di luar modul SEO, dicatat: halaman event mencocokkan pendaftaran lewat email akun yang belum diverifikasi.

Belum diuji: tampilan dilihat mata, peristiwa pelacak di browser, custom domain dan notifikasi di produksi.

## 12. Uji silang dengan `auditseo` (2026-12-26)

Scanner statis memberi 52 (800 berkas, batas bawaan) atau 67 (semua berkas) pada kode yang sama — sebagian temuan
keliru (mencocokkan teks, bukan halaman hasil render). Dua temuan nyata diperbaiki: tanggal artikel memakai `<time>`,
dan label "Diperbarui" hanya tampil bila diubah di hari lain setelah terbit (sebelumnya selalu tampil).
Belum dibuat: halaman profil penulis, IndexNow, FAQ, kebijakan retur.

`llms.txt` **dibuat** (permintaan pemilik, membatalkan keputusan § 9): `/{slug}/llms.txt` dan `/llms.txt` di domain
sendiri. Isi hanya judul + tautan konten publik yang boleh diindeks, maksimal 50 per bagian, tanpa data pribadi.
Catatan: Google tidak memakainya; dukungan layanan AI lain belum dinyatakan resmi.

## 13. Uji dengan `webane-seo-audit` v2 (2026-12-26)

Lapis 1 (statis): 75/100. Lapis 2 (7 halaman, server lokal): tidak ada tautan rapat yang bocor, tidak ada nama platform
atau tenant lain, canonical benar. 7 temuan "Meta Pixel tidak ada" keliru — Chrome tanpa layar membuktikan Pixel dan
GA4 terpasang. "Sitemap tidak ada" keliru (200). Celah nyata yang tersisa: halaman detail campaign dan halaman arsip
belum punya data terstruktur.

## 14. Satu H1 per halaman + data terstruktur campaign & arsip (2026-12-26)

Aturan: setiap halaman publik mencetak **tepat satu `<h1>`**.

| Sumber H1 ganda/kosong | Perbaikan |
|---|---|
| Layout HP dan desktop terpisah, masing-masing `<h1>` | `<h1>` hanya di layout HP (Google mengindeks versi HP); judul desktop jadi `div role="heading" aria-level="1"` — tampilan sama, pembaca layar tetap mendapat satu judul (layout yang `display:none` tidak dibaca) |
| Heading 1 di dalam isi (editor, impor WordPress, embed) | Diturunkan ke `<h2>` saat dirender di halaman publik (data tidak diubah; surat tidak terpengaruh) |
| Dua hero berjudul di landing | Hanya hero berjudul pertama yang `<h1>`, sisanya `<h2>` |
| Landing tanpa hero berjudul | `<h1>` tersembunyi dari judul halaman / nama organisasi |

Penjaga: `scripts/check-h1.ts` menghitung `<h1>` di semua halaman sitemap + arsip.

Data terstruktur: campaign detail (WebPage + DonateAction + Breadcrumb), arsip (CollectionPage + Breadcrumb).

**Hasil (server lokal):** sebelum 40 dari 67 halaman gagal, sesudah 67 lulus. Heading 1 di isi artikel, dua hero, dan
landing tanpa hero diuji dengan data sementara. Belum diuji: tampilan desktop secara visual, detail profesional (tidak ada data lokal).
