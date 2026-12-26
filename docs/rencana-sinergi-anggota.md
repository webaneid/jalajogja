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

## 6. Keputusan user (2026-12-24)
Setuju lintas tenant (ADR-0008). Mulai tahap 1.

## 7. Tahap 1 — rincian
- `public.ecosystem_terms` (migration 0101): nama resmi, kelompok, sinonim, status. Seed: bidang usaha + jenis profesi (tanpa rumpun
  aparatur) + kebutuhan lintas bidang + tambahan (Web Design, dll). Tag lama dirapikan ke nama resmi; sisanya jadi "usulan".
- Penyimpanan tetap di `offered_tags`/`needed_tags`, tetapi SELALU lewat kamus saat disimpan (sinonim → nama resmi). Satu sumber
  istilah tanpa tabel salinan yang bisa basi; tahap 2 mencocokkan lewat query atas kolom itu.
- `EcosystemPicker`: satu komponen untuk usaha, profesional, pesantren, di `/akun` dan admin.
- Ditunda: kebutuhan pribadi tanpa entri (tahap 2, di halaman Sinergi); layar admin platform untuk merapikan usulan.
- Usulan hanya muncul sebagai saran bila dipakai setidaknya satu entri.

### 7.1 Hasil tahap 1 (2026-12-24) — selesai kode, belum push/deploy, belum uji browser
123 istilah resmi. Cek: type-check, build, `smoke-ecosystem-terms.ts` dan `smoke-member-data.ts` lulus.
Tinjauan keamanan sendiri (tanpa subagent): API kamus publik hanya nama + jumlah agregat, dibatasi laju; simpan lewat jalur
berizin yang sama; maks. 30 istilah × 60 huruf. **Terbuka:** istilah ketikan anggota yang sedang dipakai muncul sebagai saran di
semua tenant tanpa moderasi (layar admin platform belum ada).
**Deploy:** migration 0101 DULU (juga merapikan tag lama — cadangkan database), baru kode.

### 7.2 Perapian istilah usulan (migration 0102)

Data produksi setelah 0101: 123 resmi + 29 usulan. Tabel pemetaan disetujui user (2026-12-24):
istilah sama arti digabung ke nama resmi (nama lama jadi sinonim), tiga istilah resmi baru
(Sablon, Kaos & Jersey; Konsultasi Hukum Waris Islam; Bekam). "Klien …", "Pembelajar …",
"Pasien bekam", dan "-" dibuang: itu mencari pelanggan, bukan kebutuhan layanan.
Tetap usulan: Distributor dan Maklon, Fasilitasi Desa, Kemitraan Primagen/Primago,
Office hotel resto cafe, Ornamen Masjid. Tanpa perubahan kode.

Catatan deploy: jangan `next start -H 127.0.0.1` — proxy internal middleware jadi
`https://localhost:3000` (EPROTO) dan semua tenant 500. Port 3000 sudah ditutup `ufw`.

## 8. Tahap 2 — rincian (`/akun/sinergi`)

### 8.1 Siapa yang melihat
Akun anggota yang login, dengan keanggotaan berstatus `active`/`inactive` di minimal satu tenant. Akun publik tidak.
Catatan: pendaftaran mandiri jalur IKPM langsung membuat keanggotaan `active` tanpa verifikasi; karena itu yang tampil
tidak boleh lebih terbuka daripada direktori publik (kontak hanya yang ber-flag publik).

### 8.2 Data
- Sumber: usaha (aktif), profesional (aktif), pesantren milik anggota, dan kebutuhan pribadi. Pemiliknya anggota
  `active`/`inactive` lintas tenant (ADR-0008). Diri sendiri dikecualikan.
- Modul yang dimatikan tenant yang sedang dibuka tidak ditampilkan.
- Kebutuhan pribadi: tabel baru `public.member_needs` (`member_id` PK, `needed_tags`, `updated_at`), migration 0103.
  Tabel sendiri supaya kode yang membaca `members` tidak bergantung pada migration. Disimpan lewat kamus yang sama.
- Cocok = nama istilah sama (tanpa beda huruf besar/kecil).

### 8.3 Halaman
1. Kebutuhan saya (isian pribadi, komponen pilih istilah yang sama).
2. "Membutuhkan yang Anda sediakan".
3. "Menyediakan yang Anda butuhkan".
Saringan: Semua · satu kecamatan · satu kabupaten · satu provinsi · satu angkatan (pilihan yang datanya belum Anda
isi tidak bisa dipilih, dengan petunjuk melengkapi). Urutan bawaan: terdekat, lalu satu angkatan.
Daerah diambil dari alamat entri; bila kosong, alamat rumah pemilik. Daerah "saya": alamat rumah dan alamat entri saya.

Kartu: nama usaha/profesi/pesantren/anggota, pemilik, angkatan, kecamatan + kabupaten, istilah yang cocok,
tombol WhatsApp/telepon/email hanya bila flag publik (kontak entri; bila tidak ada, kontak publik pemilik).
Tanpa detail jalan, tanpa omzet. Rekomendasi aturan dan "di sekitar saya" tetap tahap 3.

### 8.4 Hasil tahap 2 (2026-12-24) — selesai kode, belum push/deploy, belum uji browser
Keputusan user: bidang usaha dan jenis profesi ikut dihitung sebagai "yang disediakan" (dimajukan dari tahap 3),
ditandai "(dari bidang/profesi)". Menu Sinergi di `/akun` (anggota saja).
Cek: type-check, build, `smoke-sinergi.ts`, `smoke-ecosystem-terms.ts`, `smoke-member-data.ts` lulus.
Keamanan (tinjauan sendiri): halaman dan aksi simpan butuh sesi anggota; pemilik kebutuhan dari sesi; kontak
non-publik tidak keluar dari database; tanpa detail jalan/omzet. Sisa risiko: pendaftar mandiri langsung bisa membuka
halaman ini (lihat 8.1).
Belum ada: isian kebutuhan pribadi versi admin. Bidang usaha lama di luar kamus belum cocok (disamakan lewat sinonim
setelah daftar produksi dicek).
**Deploy:** migration 0103 DULU, baru build.

### 8.5 Bidang usaha lama (migration 0104)
Data produksi: 47 nilai bidang usaha di luar kamus. "Tekstil" (109) + "Konveksi & Fashion" (102) dan
"Kerajinan" + "Mebel & Dekorasi" tampak sebagai satu nama bidang yang terpotong di koma. Ditambahkan sebagai
sinonim (data usaha tidak diubah). Sengaja tidak dipetakan karena terlalu umum/tidak jelas: Industri Kreatif,
Industri Pendidikan & Pelatihan, Pangan & Kehutanan, Industri Pengobatan, Kesehatan & Kecantikan,
Profesi Konsultan Publik, Profesional, Produsen, dan sisanya. Urutan deploy: 0103 lalu 0104, baru build.

## 9. Tahap 3 — rincian

"Bidang usaha sebagai tawaran" sudah masuk di tahap 2. Sisanya:
- **Saran untuk Anda** (aturan tetap di `lib/sinergi-rules.ts`, bukan AI), tiap saran menyebut alasan, menampilkan
  maks. 5 penyedia terdekat (mengikuti saringan), bisa disembunyikan:
  usaha belum berbadan hukum → Notaris/Legal; usaha tanpa website → Web Design; kategori Trading/Distributor →
  Produsen di bidang yang sama; punya pesantren → pengadaan pokok, pengajar, legalitas, pengembangan (pilihan user).
  Saran tanpa penyedia tidak ditampilkan. Istilah yang Anda sendiri sediakan tidak disarankan.
- **Di sekitar Anda:** usaha anggota lain sekecamatan lalu sekabupaten, dengan pilihan "Kuliner & kafe".
- Yang disembunyikan disimpan di `member_needs.hidden_rules` (migration 0105).
- Penyimpangan dari rancangan 3.4: aturan belum bisa diubah admin platform (belum ada layarnya).
- Ditunda (permintaan user 2026-12-24): halaman khusus pendukung pesantren per tenant.

### 9.1 Hasil tahap 3 (2026-12-24) — selesai kode, belum push/deploy
Cek: type-check, build, `smoke-sinergi.ts` lulus; halaman dirender di server lokal dengan akun uji (HTTP 200, semua
bagian tampil). Tampilan belum dilihat di browser/HP. Keamanan (tinjauan sendiri): aksi sembunyikan butuh sesi anggota,
kunci aturan dari daftar tetap; data penyedia lewat penyaring kontak yang sama.
**Deploy:** migration 0103, 0104, 0105 berurutan, baru build. Termasuk perbaikan tautan berbahaya dan import.

## 10. Satukan bidang usaha yang terpotong (2026-12-25, migration 0107)
Import lama memisah di koma, sehingga "Tekstil, Konveksi & Fashion" menjadi "Tekstil" + "Konveksi & Fashion" (juga
"Kerajinan, Mebel & Dekorasi"). Import sekarang sudah menjaga nama resmi (`splitBusinessFields`). 0107 menyatukan hanya
dua nama itu; nilai asli disimpan di `public._backup_0107_business_fields`. Varian ejaan lain tidak diubah
(masih dikenali lewat sinonim 0104). Hanya data, tanpa perubahan kode; jalankan kapan saja.

## 11. Tahap 4 — rincian (2026-12-25)
Keputusan user: pemberitahuan **tanda di akun saja** (tanpa email/WA) · papan **per tenant** · kiriman **langsung tayang** ·
ringkasan pengurus **dikerjakan sekarang**.

### 11.1 Papan kebutuhan — `/akun/sinergi/papan`
- Boleh lihat dan kirim: anggota login yang di tenant itu berstatus `active`/`inactive` (forum: `forum_status` kosong/`active`).
  Kiriman hanya terlihat di tenant tempat dikirim; hilang bila pemiliknya tak lagi anggota.
- Kiriman: judul (≤80), istilah kamus (1–3), keterangan (≤500, teks biasa), berlaku 30 hari; pemilik bisa tutup/perpanjang.
  Maks. 5 aktif dan 10 kiriman baru per 24 jam.
- Kontak: pemilik memilih WhatsApp/telepon/email (minimal satu) saat mengirim; nilainya dibaca dari data anggota.
- Laporkan: satu kali per anggota. Tidak otomatis menurunkan.

### 11.2 Tanda "baru"
Angka di menu Sinergi = kiriman papan baru yang cocok dengan yang saya sediakan + penyedia baru untuk yang saya cari.
"Baru" = dibuat setelah terakhir membuka halaman masing-masing (belum pernah: 14 hari terakhir).

### 11.3 Pengurus — `/app/{slug}/ekosistem/sinergi`
Lihat: izin baca `anggota`. Turunkan kiriman: izin Edit `anggota`. Isi: kebutuhan terbanyak beserta jumlah penyedia di
organisasi (hanya angka), dan daftar kiriman aktif (yang dilaporkan di atas).

### 11.4 Data — migration `0109`
`public.need_posts`, `public.need_post_reports`, `public.member_sinergi_seen`.

### 11.5 Status & Audit Keamanan (2026-12-25)
Selesai kode, belum push/deploy. Diuji: `smoke-need-board.ts` (terbukti gagal saat aturan keanggotaan dirusak),
type-check, build, halaman papan + ringkasan dirender dengan akun uji. Tampilan belum dilihat di browser/HP.
`security-auditor`: 0 Critical/High, 1 Medium, 2 Low — DIPERBAIKI: kamus global tak bisa di-spam lewat papan;
kiriman yang diturunkan tak bisa hidup lagi karena balapan; angka papan hanya untuk anggota tenant.
**Deploy:** migration `0109` DULU, baru build.

## 12. Satu sumber kebutuhan (2026-12-26) — keputusan user
Mengganti § 11.1 (kiriman lepas di Papan) dan isian "kebutuhan pribadi" di halaman Sinergi.

- **Satu-satunya sumber** tawaran/kebutuhan: entri Usaha, Profesional, Pesantren. `member_needs.needed_tags` dan
  `need_posts` tidak lagi dibaca (tabel tidak dihapus; `member_needs` tetap dipakai untuk saran yang disembunyikan).
- Halaman Sinergi: "Data Sinergi saya" per entri (nama, Menyediakan, Mencari, tautan ubah ke form entri itu).
- Papan Kebutuhan = daftar otomatis kebutuhan anggota organisasi: **nama usaha/profesi/pesantren**, pemilik, yang
  dicari, tombol kontak yang dibuka untuk umum. "Tambah kebutuhan" = pilih entri → form entri itu (tidak ada form baru).
- Profesional tanpa jasa: tidak tampil ke orang lain (tetap).
- Pengurus: ringkasan angka + daftar kebutuhan dari sumber yang sama; moderasi kiriman tidak ada lagi.

### 12.1 Status & Audit Keamanan (2026-12-26) — selesai kode, belum push/deploy, tanpa migration
- Tinjauan mandiri (tanpa subagent): Server Action tulis bertambah nol (kirim/tutup/lapor/turunkan/simpan kebutuhan
  dihapus). Papan hanya untuk anggota tenant; daftar pengurus butuh akses baca `anggota`; kontak hanya yang ber-flag
  publik (dipilih di SQL); profesional tanpa jasa tidak tampil.
- Uji: `smoke-sinergi.ts`, `smoke-need-board.ts`, `smoke-profesional.ts` lulus; uji kebocoran dibuktikan gagal saat
  saringan dibuka.
- Diuji di browser (localhost, lebar HP): halaman Sinergi, Papan, tombol Ubah untuk usaha. Belum: Ubah profesi dan
  pesantren, halaman pengurus, custom domain.

### 12.2 Halaman Sinergi (2026-12-26)
- Daftar cocok menyebut "Cocok dengan: {usaha/profesi/pesantren saya}".
- "Di sekitar Anda": Semua · Satu provinsi · Satu kabupaten · Satu sektor · Satu bidang · Satu marhalah · Kuliner.
  Saringan yang datanya belum saya isi tidak ditampilkan. "Semua" = semua usaha anggota, terdekat dulu.
- 10 kartu per halaman di ketiga daftar (`h1`, `h2`, `h3`).
- Tombol mata ke halaman detail publik HANYA untuk anggota organisasi ini (halaman detail memang dibatasi begitu;
  tidak menautkan ke domain/organisasi lain).
- Uji `smoke-sinergi.ts` 20 cek lulus; browser lebar HP: paginasi, saringan tampil, detail 200. Belum: custom domain,
  saringan provinsi/kabupaten di browser.

### 12.3 Filter entri (2026-12-26) — menggantikan kotak "Form Sinergi" di halaman Sinergi
- Dropdown berpencarian (`Combobox`): Semua · tiap usaha/profesi/pesantren saya (`?punya={source}-{id}`); menyaring
  daftar cocok, saran, dan "satu sektor/bidang". Di sebelahnya tombol **Ubah** (tampil bila satu entri terpilih).
- Kotak data sinergi dihapus dari halaman Sinergi. Bingkai "Form Sinergi" tetap ada di form usaha/profesi/pesantren.
- "Di sekitar Anda": Semua/provinsi/kabupaten jadi dropdown; sektor, bidang, marhalah, kuliner tetap tombol.
- Istilah user: **"filter" = dropdown berpencarian**, "tombol" = tombol.

### 12.4 "Circle Anda" (2026-12-26) — menggantikan "Di sekitar Anda" (§ 12.2–12.3)
- Circle = yang ada di lingkaran saya, bukan semua usaha. Dropdown "Circle Area": provinsi (bawaan) · kabupaten ·
  kecamatan — hanya yang alamatnya sudah diisi. Tanpa alamat: tidak menampilkan siapa pun.
- Tombol: Satu sektor · Satu bidang (di dalam Circle Area; dropdown acuan: semua / tiap usaha & profesi saya,
  bawaan ikut filter halaman; usaha dibanding usaha, profesi dibanding profesi) · Satu marhalah (semua daerah).
- Tombol kuliner dihapus.

### 12.5 "Semua data" sebagai kepala filter (2026-12-26)
- Circle Area: **Semua data** (bawaan) · provinsi · kabupaten · kecamatan. Membatasi semua tombol di bawahnya,
  termasuk Satu marhalah (mengganti "semua daerah" di § 12.4).
