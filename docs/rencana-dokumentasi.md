# Rencana Dokumentasi Pengguna (`jalakarta.com/dokumentasi`)

> **Status 2027-01-01:** tahap 0–7 selesai di branch `dokumentasi`. Belum masuk `main`, belum push. Dua panduan ditahan karena fiturnya belum jalan: menyetujui mitra (temuan 29) dan melaporkan program kerja (temuan 41).
> **Alamat dipisah per pembaca** (permintaan user): `/dokumentasi/{perkenalan,anggota,pengurus,produsen}/{slug}`. Menu kiri hanya
> menampilkan dokumentasi yang sedang dibuka. Folder isi sama: `content/dokumentasi/panduan/{pembaca}/`, daftarnya di `daftar.ts` tiap folder.
> Menambah panduan: tulis isi di `apps/web/content/dokumentasi/panduan/{pembaca}/`, daftarkan di `daftar.ts` folder itu, buat alur di
> `apps/web/scripts/dokumentasi/alur/`, jalankan `ambil-gambar.ts`, lalu `periksa.ts`. Gambar HP disimpan 780px (2x dari
> lebar 390) supaya tajam. Temuan dicatat di `docs/temuan-dokumentasi.md`.

Disetujui user 2027-01-01. Perintah kerja: `docs/prompt-dokumentasi.md`.

## 1. Tujuan

Panduan langkah demi langkah bergambar, berbahasa Indonesia, untuk orang yang tidak paham teknis.
Satu panduan = satu tujuan, misalnya "Cara menambah anggota".

Pembaca: (A) anggota dan pengunjung, (B) pengurus, (C) produsen. Admin platform tidak didokumentasikan.

## 2. Keputusan user

- Alamat **`/dokumentasi`** (2027-01-01). Ini menggantikan `/documentation` yang tertulis di prompt.
- Acuan tampilan: `https://bantuanku.org/documentation`, termasuk **logo Webane** di kepala halaman.

### Nama brand (WAJIB)
Brand yang terlihat pembaca hanya **Jalakarta** (`jalakarta.com`). Kata **"jalajogja" tidak boleh muncul** di teks,
gambar, alamat, nama berkas gambar, judul, metadata, atau sitemap. `jalajogja` hanya nama folder, paket, dan database
lokal. Skrip pemeriksa isi harus gagal bila menemukannya (huruf besar maupun kecil) di isi dan nama berkas, dan setiap
gambar dilihat satu per satu (hati-hati terminal, jalur berkas, dan layar alat pengembang).

## 3. Tampilan

Mengikuti acuan: kepala halaman berisi logo Webane + "Dokumentasi Jalakarta", lalu tiga kolom.

| Kolom | Isi | Di HP |
|---|---|---|
| Kiri | Pencarian judul + daftar isi per bagian | Dilipat di balik tombol "Daftar isi" (di acuan selalu terbuka, sehingga isi panduan terdorong ke bawah) |
| Tengah | Judul, ringkasan, tanggal diperbarui, isi, tautan sebelumnya/berikutnya | Lebar penuh |
| Kanan | "Di halaman ini" | Disembunyikan |

- Lebar `max-w-7xl mx-auto px-4`, garis `border-border`, tombol memakai sistem `.btn`.
- Tepat satu `<h1>`: judul panduan. Tulisan "Dokumentasi Jalakarta" di kepala halaman bukan heading.
- `/dokumentasi` = halaman awal dengan pilihan "Saya anggota", "Saya pengurus", "Saya produsen".
- Gambar bisa diklik untuk diperbesar.

### Susunan satu panduan
1. Untuk siapa dan hak akses yang dibutuhkan
2. Langkah bernomor, satu aksi per langkah, nama tombol persis seperti di layar
3. Gambar di langkah yang membutuhkannya
4. Hasil yang seharusnya terlihat
5. Masalah yang sering muncul

## 4. Teknis

### Alamat
- `/dokumentasi` dan `/dokumentasi/[slug]` (satu tingkat, slug unik, contoh `/dokumentasi/cara-menambah-anggota`).
- Rute statis di `apps/web/app/dokumentasi/`, tanpa database dan tanpa login.

### Tiga hal yang wajib ditangani
1. **Pengalihan alamat admin lama.** `next.config.ts` mengalihkan `/{slug}/donasi`, `/{slug}/toko`, `/{slug}/pengurus`,
   `/{slug}/dokumen`, dan lainnya ke `/app/{slug}/...`. Alamat seperti `/dokumentasi/toko` akan ikut terlempar. Aturan itu
   hanya aktif di host `jalakarta.com`, jadi **tidak terlihat saat uji biasa di localhost**. Solusi: tambahkan `dokumentasi`
   ke pengecualian `TENANT_SLUG`; uji dengan header `Host: jalakarta.com`.
2. **Slug tenant.** `createTenantAction` hanya memeriksa pola huruf, belum punya daftar slug terlarang. Tambahkan
   `dokumentasi` sebagai slug terlarang. Di DB lokal belum ada tenant ber-slug itu; **produksi perlu dicek sebelum deploy**.
3. **Domain milik tenant.** Dari pembacaan `middleware.ts`, `forbis.id/dokumentasi` ditulis ulang menjadi halaman tenant,
   jadi dokumentasi platform tidak tampil di sana. Diuji, tanpa mengubah middleware.

Poin 1 dan 2 menyentuh kode aplikasi, tetapi hanya untuk mencadangkan alamat. Perilaku lain tidak berubah.

### Penyimpanan isi
Berkas TypeScript di `apps/web/content/dokumentasi/`, satu berkas per panduan, ditambah satu daftar isi.

| Pilihan | Kelebihan | Kekurangan |
|---|---|---|
| **Data terstruktur (dipilih)**: langkah, gambar, hasil, masalah | Semua panduan seragam, kolom yang lupa diisi ketahuan saat type-check, tanpa HTML mentah | Tata letak bebas lebih terbatas |
| HTML di dalam berkas (cara Bantuanku) | Bebas | Mudah tidak seragam, HTML mentah |
| MDX | Enak ditulis | Butuh library baru |

Skrip pemeriksa memastikan setiap panduan ada di daftar isi, slug tidak ganda, tautan antarpanduan hidup, dan setiap
gambar ada berkasnya serta punya teks alternatif.

### Gambar
- `apps/web/public/gambar-dokumentasi/{slug}/{nomor}-{nama}.webp`; versi HP berakhiran `-hp`.
- Lebar 1280px dan 390px, WebP lewat Sharp (sudah terpasang).
- Masuk git supaya ikut terdeploy. Sasaran di bawah 150 KB per gambar.
- Logo: salin `logo-webane.svg` dari repo Bantuanku ke `apps/web/public/`.

### SEO
Judul, deskripsi, canonical per panduan, dan sitemap khusus dokumentasi. Aplikasi belum punya sitemap di tingkat platform
(yang ada hanya per tenant), jadi dibuat baru dan didaftarkan di `app/robots.ts`.

## 5. Screenshot dan data contoh

Diambil otomatis dengan Playwright (sudah terpasang), meniru pola `apps/web/scripts/e2e-work-program.ts`, sehingga gambar
bisa diambil ulang saat tampilan berubah. Setiap langkah tetap dicoba sendiri di browser sebelum ditulis.

### Organisasi contoh
Skrip membuat organisasi khusus di DB lokal dan bisa menghapusnya lagi. Skrip menolak jalan bila DB bukan lokal.

| Organisasi | Tipe | Kegunaan |
|---|---|---|
| Forum Contoh Nusantara (`forum-contoh`) | forum | Hampir semua panduan, termasuk gabung forum dan Laporan Tahunan |
| PC IKPM Contoh (`cabang-contoh`) | cabang | Hanya hal yang berbeda di cabang |

Isi: sekitar 15 anggota rekaan; akun Owner, Ketua, Sekretaris, Bendahara, peran "Ikut Divisi", anggota biasa, akun publik,
produsen; satu periode kepengurusan dengan tiga divisi; post, halaman, menu; surat; notulen; program kerja; laporan tahunan;
campaign; event dan tiket; produk, pesanan, tagihan; pengumuman; dokumen.

### Pengaman
- Semua email `@contoh.test`; nomor HP, rekening, dan NIK rekaan dan jelas bukan milik orang.
- Halaman direktori diperiksa: anggota dari organisasi lokal lain tidak boleh ikut tampil (halaman Sinergi menjangkau
  seluruh anggota lintas tenant, ADR-0008).
- Token, kunci API, dan tautan tanda tangan ditutup sebelum gambar diambil.
- Semua gambar dilihat satu per satu sebelum commit.

### Keadaan lokal (dicek 2027-01-01)
- MinIO menyala (`localhost:9000`, sehat) tanpa Docker. Unggah gambar bisa dicoba.
- SMTP dan layanan WhatsApp platform **tidak diisi** di `.env.local`. SMTP milik organisasi contoh juga dikosongkan, jadi
  tidak ada pesan yang keluar.
- Kunci RajaOngkir **terisi**. Kuota 100 panggilan per hari bisa jadi dipakai bersama produksi, jadi panduan ongkir diambil
  sekali saja.

### Yang tidak bisa dicoba penuh di lokal
| Hal | Kendala | Usul |
|---|---|---|
| Masuk dengan Google | `GOOGLE_CLIENT_SECRET` tidak ada di lokal | Tulis sampai tombolnya; lanjutannya dikonfirmasi user |
| Hubungkan WhatsApp (pindai QR) | Layanan GOWA tidak terpasang di lokal | Langkah dikonfirmasi user |
| Domain sendiri dan verifikasi DNS | Butuh domain sungguhan | Panduan mengacu `docs/panduan-custom-domain.md`, dikonfirmasi user |
| Kode OTP dan email undangan | Tidak ada pengiriman | Tampilkan layarnya saja |

## 6. Daftar isi

### Memulai
Pengenalan Jalakarta · Saya harus mulai dari mana · Arti istilah (cabang, forum, angkatan, periode, tagihan)

### A. Anggota dan pengunjung
- **Akun**: daftar sebagai anggota IKPM · daftar sebagai umum · masuk · masuk dengan Google · lupa password · aktivasi akun ·
  naik dari akun umum menjadi anggota
- **Data saya**: melengkapi data · data usaha · data profesional · data pesantren · alamat kirim · menyetujui perubahan data
- **Organisasi**: gabung forum · Sinergi anggota · Program Sinergi
- **Belanja dan donasi**: belanja dan checkout · ambil sendiri · memakai voucher · konfirmasi pembayaran · donasi · qurban ·
  riwayat transaksi dan konfirmasi barang diterima
- **Event**: daftar event dan tiket · melihat tiket
- **Dokumen**: tanda tangan lewat tautan · memeriksa keaslian lewat QR

### B. Pengurus
- **Mulai**: masuk pertama kali · mengenal dashboard · hak akses tiap peran
- **Anggota**: menambah · mencari dan menyaring · mengubah data · impor Excel · ekspor · anggota pending · kode aktivasi ·
  Program Sinergi · pengaturan keanggotaan
- **Pengurus**: membuat periode · divisi · menambah pengurus dan hak akses · staf · mengakhiri akses · sejarah ketua
- **Akun**: mengelola akun publik
- **Media**: mengunggah dan memotong gambar
- **Website**: menulis post · halaman · menyusun beranda · menu dan submenu · kategori · pesan masuk · sidebar · impor WordPress
- **Pengumuman**: membuat pengumuman dan popup
- **Surat**: surat keluar · tanda tangan · surat massal · surat masuk dan disposisi · nota dinas · arsip surat lama · template ·
  kontak · rekap · pengaturan surat
- **Notulensi**: membuat notulen · tanda tangan dan membagikan
- **Keuangan**: memverifikasi pembayaran · tagihan · pemasukan · pengeluaran · jurnal dan akun · laporan · voucher · cicilan
- **Donasi**: membuat campaign · mencatat donasi · menyalurkan donasi
- **Event**: membuat event dan tiket · peserta · check-in dengan kamera
- **Program Kerja**: menyusun dan mengajukan · mengesahkan · mencatat pelaksanaan · evaluasi rapat
- **Laporan Tahunan**: membuat dan mengisi · lampiran keuangan · tanda tangan dan mencabut · unduh PDF
- **Dokumen**: mengunggah dan versi · kategori dan visibilitas
- **Toko**: produk · produk bervariasi · pesanan · pengiriman, resi, label · asal kirim · mitra · produsen dan pengajuan ·
  pencairan produsen · pengaturan toko
- **Pengaturan**: umum · tampilan · website · kontak · rekening dan QRIS · email (Resend dan Gmail) · WhatsApp dan notifikasi ·
  domain · SEO · pengguna · ongkos kirim

### C. Produsen
Mengajukan diri · syarat dan tanda tangan · profil dan gudang · menambah produk · pesanan · batch, label, resi · voucher ·
saldo · rekening dan pencairan

Perkiraan: sekitar 105 panduan. Bisa bergeser saat alurnya dicoba.

### Tidak ditulis
Subdomain, paket berlangganan, donasi rutin, multi-tiket per transaksi, MoU: belum ada atau belum dipakai.
COD tidak dipakai. Halaman `editor-test` dan `seo-test` hanya untuk pengembangan.

### Tambahan hasil tinjauan 2027-01-01
Belum ada di daftar di atas, padahal halamannya ada:
- **A:** direktori anggota, pesantren, usaha, dan profesional (termasuk data apa yang tampil ke publik) · statistik ·
  agenda · pengumuman dan lonceng · foto saya (`/akun/media`) · menjadi mitra penjual (`/akun/mitra`)
- **B:** Laporan Tahunan hanya untuk Forum dan Cabang (angkatan/marhalah tidak); tulis itu di panduannya.

## 7. Urutan pengerjaan

| Tahap | Isi | Berhenti? |
|---|---|---|
| 0 | Rencana ini | **Ya, persetujuan** |
| 1 | Kerangka halaman, organisasi contoh seperlunya, satu panduan utuh: **"Cara menambah anggota"** | **Ya, persetujuan gaya** |
| 2 | Memulai + Pengurus: Mulai, Anggota, Pengurus | Lapor + commit |
| 3 | A. Anggota dan pengunjung | Lapor + commit |
| 4 | Keuangan, Donasi, Event, Toko | Lapor + commit |
| 5 | Surat, Notulensi, Program Kerja, Laporan Tahunan, Dokumen | Lapor + commit |
| 6 | Website, Media, Pengumuman, Pengaturan, Akun | Lapor + commit |
| 7 | C. Produsen | Lapor + commit |

Laporan Tahunan berbatas kumpul 20 Januari 2027. Bila panduannya dibutuhkan sebelum itu, tahap 5 bisa didahulukan.

### Bergantung pada perubahan yang akan datang
`docs/rencana-font-brand.md` (belum dikerjakan) akan mengubah layar **Tampilan**, **Surat → Pengaturan**, dan mungkin
memindahkan **Website** dan **SEO** dari Pengaturan ke modul Website. Panduan dan screenshot layar-layar itu dikerjakan
**paling akhir**, sesudah perubahan tersebut selesai atau dibatalkan. Tahap lain tidak terdampak.

### Berbagi folder dengan agent lain
Ada sesi lain yang bekerja di repo yang sama. Commit hanya berkas milik sendiri dengan menyebut namanya (jangan
`git add -A`), cek `git status` dan `git log` sebelum commit, dan jangan menjalankan `bun run build` atau server dev
bersamaan (folder `.next` dipakai bersama). Bila kedua sesi harus jalan serentak, pakai `git worktree` terpisah.

## 8. Cara uji

`type-check`, `build`, skrip pemeriksa isi, tepat satu `<h1>`, tampilan 1280px dan 390px, uji header `Host: jalakarta.com`
dan host domain tenant, slug `dokumentasi` ditolak saat membuat tenant, lalu pemeriksaan keamanan sesuai `docs/SOP.md`.

Bug atau alur membingungkan dicatat di `docs/temuan-dokumentasi.md`, tidak diperbaiki sendiri. Push dan deploy hanya bila
diminta.
