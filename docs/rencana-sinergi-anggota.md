# Sinergi Anggota — Rencana Rancang Ulang

Ditulis 2026-12-24. Status: **RENCANA, menunggu persetujuan user. Belum ada kode.**
Melanjutkan `docs/arsitektur-ekosistem.md` (tag tawaran/kebutuhan yang sekarang).

## 1. Keluhan user
1. Isian "Menawarkan/Membutuhkan" opsional dan tujuannya tidak jelas.
2. UI input buruk: sulit menulis, mencari, dan melihat istilah yang sudah ada.
3. Tawaran dan kebutuhan tidak sinkron; harus satu sumber istilah.
4. Anggota tidak bisa melihat siapa yang membutuhkan produk/jasanya.
5. Tidak ada rekomendasi dari data yang sudah ada (belum berbadan hukum → notaris; belum punya web → web designer;
   pesantren → kebutuhan yang lazim; trader/reseller → produsen; per daerah, angkatan, kabupaten, provinsi).

## 2. Kondisi sekarang (dari kode)
- Data produksi: usaha 786 (menawarkan 28, membutuhkan 10); profesional 37 (7, 4); pesantren 26 (2, 3).
- Saran istilah = 52 bidang usaha + 15 tambahan, satu daftar datar. "Web Design" dan "Notaris" TIDAK ada di daftar itu
  ("Notaris" hanya ada di daftar jenis profesi). Tiga daftar istilah terpisah: bidang usaha, jenis profesi, tag.
- Input (`TagMultiSelect`): hanya 8 saran tampil, tanpa kelompok, cocok huruf persis, teks bebas → ejaan ganda.
- Tag disimpan sebagai teks di tiap entri; pencocokan hanya filter manual di direktori publik.
- Sudah tersedia untuk rekomendasi: `legality` usaha, website (sosmed), kategori (Produsen/Distributor/Trading),
  alamat ketiga entitas, angkatan anggota.

Data usaha produksi (786): bidang usaha 724 (92%), sektor 769, kategori 745, legalitas 715 — **417 belum berbadan hukum**,
alamat 776 (99%), sosmed 414 (kolom website di dalamnya belum dihitung).
Artinya: bidang usaha bisa langsung jadi "menawarkan", dan saran notaris serta pengelompokan daerah bisa jalan tanpa isian baru.

## 3. Rancangan

### 3.1 Satu kamus istilah
- `ecosystem_terms`: nama, kelompok, jenis (jasa/produk), sinonim, status (resmi/usulan).
- `ecosystem_listings`: anggota, asal (pribadi/usaha/profesional/pesantren), istilah, arah (menawarkan/membutuhkan).
- Tawaran dan kebutuhan menunjuk ID istilah yang sama → cocok = ID sama. Tidak bergantung ejaan.
- Kamus awal: gabungan bidang usaha + jenis profesi + tag, dibersihkan. Istilah baru dari anggota = usulan, dirapikan admin platform.
- Kebutuhan boleh milik anggota tanpa usaha.

### 3.2 Input baru
Pertanyaan biasa ("Apa yang Anda jual/sediakan?", "Apa yang sedang Anda cari?"), satu kotak cari yang mengenali sinonim,
pilihan per kelompok yang bisa diklik, jumlah anggota per istilah, dan kalimat manfaat ("12 anggota sedang mencari ini").

Satu komponen yang sama di SEMUA tempat: usaha, profesional, pesantren (pesantren juga punya unit usaha dan kebutuhan),
kebutuhan pribadi anggota, dan versi admin di halaman edit anggota.

### 3.3 Halaman `/akun/sinergi`
1. Yang membutuhkan produk/jasa saya.
2. Yang menyediakan kebutuhan saya.
3. Rekomendasi untuk saya (3.4).
4. Di sekitar saya (usaha, kuliner, dll).
Saringan: satu kecamatan · satu kabupaten · satu provinsi · satu angkatan. Urutan bawaan: terdekat dulu.

### 3.4 Rekomendasi berbasis aturan (bukan AI)
| Kondisi | Disarankan |
|---|---|
| Legalitas usaha = belum ada | Notaris, konsultan legalitas |
| Usaha tanpa website | Web designer |
| Kategori Trading/Distributor | Produsen di bidang yang sama, terdekat |
| Punya pesantren | Daftar kebutuhan lazim (pengadaan, pengajar, legalitas yayasan) — user menentukan isinya |
Aturan berupa data yang bisa diubah admin platform. Tiap saran menyebut alasannya dan bisa disembunyikan.

### 3.5 Privasi
Kontak hanya tampil sesuai pilihan publik pemiliknya. Kebutuhan hanya terlihat oleh anggota yang login.
Alamat maksimal sampai kecamatan untuk pengelompokan; detail jalan tidak ditampilkan.

## 4. Tahapan
| Tahap | Isi | Hasil terasa |
|---|---|---|
| 1 | Kamus istilah, pindahkan tag lama, input baru | Isian mudah dan seragam |
| 2 | `/akun/sinergi`: saling cocok + saringan daerah/angkatan | Anggota tahu gunanya |
| 3 | Rekomendasi berbasis aturan + bidang usaha sebagai tawaran otomatis | Berguna walau anggota belum mengisi |
| 4 | Pemberitahuan cocok baru, ringkasan pengurus, posting kebutuhan | Kolaborasi aktif |
Tiap tahap: rencana rinci → kode → type-check → audit → commit (`docs/SOP.md`).

## 5. Keputusan yang dibutuhkan
- **Jangkauan.** Sekarang direktori dikunci per tenant (`arsitektur-direktori-publik.md`). "Antar angkatan/kabupaten/provinsi"
  butuh lintas tenant. Usul: halaman sinergi (login saja) menjangkau seluruh anggota IKPM; direktori publik tetap per tenant.
  Ini mengubah aturan yang sudah dikunci → perlu persetujuan user dan ADR.
- Kebutuhan lazim pesantren: daftar diisi user.
