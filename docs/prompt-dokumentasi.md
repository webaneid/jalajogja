# Prompt untuk agent pembuat dokumentasi

Salin seluruh isi di bawah garis ke sesi Claude Code yang baru, dibuka di folder repo ini.

---

Kamu membuat **halaman dokumentasi pengguna** Jalakarta di `jalakarta.com/dokumentasi`: panduan langkah demi langkah
bergambar, berbahasa Indonesia, untuk orang yang tidak paham teknis.

## Baca dulu
`CLAUDE.md`, `docs/SOP.md`, lalu dokumen `docs/arsitektur-*.md` sesuai modul yang sedang kamu tulis. Dokumen bisa
tertinggal dari kode: **sumber kebenaran adalah aplikasinya**. Setiap langkah yang kamu tulis harus sudah kamu lakukan
sendiri di browser.

## Brand
Yang terlihat pembaca hanya **Jalakarta**. Kata "jalajogja" (nama folder repo) tidak boleh muncul di mana pun: teks,
gambar, alamat, nama berkas, metadata.

## Pembaca dan isi

**A. Anggota dan pengunjung** (website tenant dan `/{slug}/akun`)
Daftar (anggota IKPM dan umum), masuk, lupa password, masuk dengan Google, aktivasi akun, melengkapi data, data usaha /
profesional / pesantren, gabung forum, belanja dan checkout, konfirmasi pembayaran, donasi, daftar event dan tiket,
riwayat transaksi, tanda tangan lewat tautan, verifikasi QR.

**B. Pengurus tenant** (`/app/{slug}`)
Mulai: masuk pertama kali, mengenal dashboard, hak akses per peran. Lalu per menu di sidebar: Anggota, Pengurus
(periode, divisi, staf), Akun, Media, Website (post, halaman, menu dan submenu), Pengumuman, Surat, Notulensi, Keuangan,
Donasi, Event, Program Kerja, Laporan Tahunan (termasuk tanda tangan dan cabut), Dokumen, Toko (produk, pesanan,
pengiriman, produsen), Pengaturan (terutama Email/Resend, WhatsApp, pembayaran, domain).

**C. Produsen** (`/app/{slug}/portal-produsen`).

Admin platform (`/platform`) **tidak** didokumentasikan.

## Cara kerja (berhenti untuk persetujuan)

1. **Rencana dulu.** Tulis `docs/rencana-dokumentasi.md`: daftar isi lengkap, struktur alamat, cara menyimpan konten dan
   gambar, data contoh yang dibutuhkan, urutan pengerjaan. Tunggu persetujuan saya.
2. **Satu contoh utuh** (kerangka halaman + satu panduan bergambar). Tunggu persetujuan gaya dan tampilannya.
3. Kerjakan per bagian. Tiap selesai satu bagian, laporkan dan commit.

## Screenshot — wajib aman

- Hanya dari **lingkungan lokal** (`bun run dev --filter=@jalajogja/web`, port 6202). Jangan pernah dari produksi.
- Database lokal bisa berisi data orang sungguhan. Buat **tenant contoh** khusus dokumentasi dengan data rekaan (nama,
  nomor HP, email `@contoh.test`, rekening palsu). Tidak boleh ada data pribadi asli, API key, token, atau tautan tanda
  tangan yang terlihat di gambar.
- Jangan mengirim email atau WhatsApp sungguhan. Periksa `.env.local` sebelum menguji form yang mengirim pesan.
- Jangan mencetak isi `.env*` ke layar atau menaruhnya di dokumen.
- Ambil dua ukuran bila tampilannya berbeda: laptop (1280px) dan HP (390px). Simpan WebP yang sudah dikompres.
- Unggah gambar di aplikasi butuh MinIO. Bila lokal belum jalan, beri tahu saya, jangan diakali.

## Teknis

- Buat sebagai rute statis di `apps/web/app/dokumentasi/` (publik, tanpa login). Aplikasi punya rute dinamis
  `[tenant]`, jadi: pastikan tidak ada tenant ber-slug `dokumentasi`, dan **cadangkan slug itu** di validasi pembuatan
  tenant.
- Di domain milik tenant (mis. forbis.id) alamat `/dokumentasi` jangan menampilkan dokumentasi platform. Periksa
  `apps/web/middleware.ts` dan uji.
- Lebar `max-w-7xl mx-auto px-4`, tepat satu `<h1>` per halaman, tombol memakai sistem di CLAUDE.md, border memakai
  `border-border`, rapi di HP.
- Perlu daftar isi di samping (di HP bisa dibuka-tutup), pencarian judul, tautan sebelumnya/berikutnya, SEO dan sitemap.
- Jangan menambah library baru tanpa bertanya.

## Gaya tulisan

Satu panduan = satu tujuan ("Cara menambah anggota"). Susunannya: untuk siapa dan hak akses yang dibutuhkan → langkah
bernomor, satu aksi per langkah, nama tombol persis seperti di layar → gambar → hasil yang seharusnya terlihat → masalah
yang sering muncul. Kalimat pendek, tanpa istilah teknis.

## Batasan

- Jangan mengubah perilaku aplikasi. Bila menemukan bug atau alur yang membingungkan, catat di
  `docs/temuan-dokumentasi.md` dan laporkan, jangan diperbaiki sendiri.
- Jangan dokumentasikan fitur yang belum ada atau tidak bisa kamu coba; tulis sebagai pertanyaan.
- Boleh commit setelah type-check dan pemeriksaan keamanan. **Jangan push dan jangan deploy** tanpa saya minta.
