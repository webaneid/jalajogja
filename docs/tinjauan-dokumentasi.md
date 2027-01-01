# Tinjauan hasil dokumentasi (2027-01-01)

Dasar: `main` lokal `771e976e` (132 panduan, 1149 gambar, `periksa.ts` lolos, nama "jalajogja" tidak muncul di teks dan
nama berkas). Seluruh teks dibaca; gambar hanya dicek contoh. Isi klaim dicocokkan ke kode hanya untuk poin di bawah.

> **Status A dan B (2027-01-01):** A1–A6 dan B1–B4 selesai. Semua gambar (1.171) dibaca teksnya: tidak ada lagi alamat
> komputer lokal; yang salah hanya `4-isi-formulir` dan `5-kirim-pengajuan`. **B5 menunggu C1 dan C2.**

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

## C. Kode aplikasi (bukan tugas penulis dokumentasi)

Sudah dicocokkan ke kode:
1. Menyetujui mitra gagal (temuan 29): `toko/mitra/actions.ts` menyimpan ID pengguna, DDL `mitras.approved_by` menunjuk `officers`.
2. "Tambah laporan" program kerja rusak (temuan 41): `program-view.tsx` menyambung path ke alamat yang sudah berisi `?periode=`.
3. Surat baru "Kirim/Arsipkan" tetap Draft (temuan 42): `createLetterAction` selalu `draft`. Sesudah diperbaiki, hapus
   jalan memutar di `membuat-surat-keluar` dan `meminta-tanda-tangan-surat`.
4. Pengurus bisa menyimpan nomor HP ganda (temuan 1): `upsertMemberContactAction` tanpa `phoneTaken()`.
5. Halaman Domain menulis `app.jalakarta.com/{slug}` (temuan 53).

## D. Sebelum deploy

1. **Tidak ada satu pun tautan ke `/dokumentasi`** dari halaman depan, dashboard, atau akun. Orang tidak akan menemukannya.
2. `app/robots.ts` sekarang mencantumkan sitemap `jalakarta.com` juga di domain milik organisasi (mis. `forbis.id/robots.txt`).
   Tampilkan hanya di host platform.
3. Kecil: `createTenantAction` memeriksa `dokumentasi` dua kali (sudah ada di `RESERVED_SLUGS`).
4. Catatan: gambar 45 MB masuk git dan bertambah setiap diambil ulang.
