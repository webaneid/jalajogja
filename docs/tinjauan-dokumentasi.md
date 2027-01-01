# Tinjauan hasil dokumentasi (2027-01-01)

Dasar: `main` lokal `771e976e` (132 panduan, 1149 gambar, `periksa.ts` lolos, nama "jalajogja" tidak muncul di teks dan
nama berkas). Seluruh teks dibaca; gambar hanya dicek contoh. Isi klaim dicocokkan ke kode hanya untuk poin di bawah.

> **Status A dan B (2027-01-01):** A1–A6 dan B1–B4 selesai. Semua gambar (1.171) dibaca teksnya: tidak ada lagi alamat
> komputer lokal; yang salah hanya `4-isi-formulir` dan `5-kirim-pengajuan`. B5 dan penyesuaian § C juga
> selesai: `mengelola-mitra`, `melaporkan-program-kerja` (menggantikan `mencatat-pelaksanaan-program`), surat, dan Domain.

## A. Kurang tepat — perbaiki di panduan

| # | Panduan | Sekarang | Seharusnya |
|---|---|---|---|
| A1 | `mendaftarkan-organisasi` langkah 3 | klik "Verifikasi email saya" | klik **Kirim tautan verifikasi**, buka email, klik tautan, lalu **Verifikasi email saya** (harus masuk di akun yang sama) |
| A2 | `mendaftarkan-organisasi` tabel berkas | SK "boleh menyusul" | "boleh dikosongkan". Sesudah dikirim tidak bisa dilampirkan, kecuali diminta memperbaiki |
| A3 | `mendaftarkan-organisasi` langkah 1–2 | hanya email dan kata sandi | sebut juga Google; tambah masalah "Data akun Anda perlu diperiksa pengelola" (nomor/email bentrok dengan data anggota) |
| A4 | `daftar-anggota-ikpm`, `daftar-akun-umum` | selalu ada kode WhatsApp | kode hanya bila organisasi menyalakannya. Tambah masalah "Kode verifikasi belum bisa dikirim saat ini" → WhatsApp organisasi sedang terputus, hubungi pengurus (terjadi di produksi hari ini) |
| A5 | `berbelanja` masalah "Diminta kode" | "Nomor itu sudah punya akun" | nomor sudah tercatat (akun, data anggota, atau pernah memesan); kode bisa lewat WhatsApp atau email |
| A6 | gambar `mendaftarkan-organisasi/4-isi-formulir` | tertulis `localhost:6230/forum-petani` | ambil ulang; periksa juga versi HP dan gambar lain yang memuat alamat |

## B. Belum ada — usul ditambah

1. **Membayar cicilan** (sisi anggota). Saat ini hanya disebut sekilas di panduan pengurus.
2. **Data pribadi saya**: siapa yang melihat, cara minta salinan atau penghapusan, tautan ke `/privasi`.
3. **Saat pengurus berganti**: daftar serah terima (periode baru, akses, rekening, WhatsApp, email, penanggung jawab).
4. `siapa-yang-memakai-jalakarta` → tambah tautan "Mendaftarkan organisasi".
5. Dua panduan yang ditahan (menyetujui mitra, melaporkan program kerja) — terbitkan sesudah bug C1 dan C2 diperbaiki.

## C. Kode aplikasi — SUDAH DIPERBAIKI 2027-01-01

Kelimanya diperbaiki dan diuji (temuan 29, 41, 42, 1, 53). Penulis dokumentasi perlu menyesuaikan:
1. **Mitra** (29): menyetujui dan menolak pengajuan sekarang berhasil. Panduan mitra untuk pengurus bisa dibuat
   (`alur/mitra-toko.ts`).
2. **Program Kerja** (41): "Tambah laporan" dan klik laporan membuka formulirnya. Panduan bisa dibuat
   (`alur/melaporkan-program-kerja.ts`); jalan memutar lewat Laporan Tahunan tidak diperlukan lagi.
3. **Surat** (42): "Kirim Surat", "Arsipkan", dan "Jadikan Draft" tersimpan, pada surat baru maupun draf lama; Lampiran
   dan layout tanda tangan ikut tersimpan sejak simpan pertama. Hapus anjuran "simpan draft dulu" di
   `membuat-surat-keluar` dan `meminta-tanda-tangan-surat`.
4. **Nomor HP ganda** (1): pengurus sekarang mendapat pesan "Nomor HP/WhatsApp itu sudah dipakai anggota atau akun
   lain." Impor anggota belum memeriksa hal ini.
5. **Halaman Domain** (53): alamat bawaan `jalakarta.com/{slug}`; gambarnya perlu diambil ulang.

## D. Sebelum deploy — poin 1–3 SELESAI 2027-01-01

1. Tautan panduan ada di kaki halaman depan, menu pengguna dashboard dan portal produsen, serta akun anggota
   (hanya di domain platform).
2. `robots.txt` hanya mencantumkan sitemap di host platform.
3. Pemeriksaan slug `dokumentasi` yang ganda dihapus.
4. Catatan: gambar 45 MB masuk git dan bertambah setiap diambil ulang.
