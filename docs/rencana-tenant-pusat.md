# Rencana: Dashboard IKPM Pusat untuk PP IKPM Gontor

Tanggal: 2027-01-02. Status: **rencana, belum ada kode**.

## 1. Tujuan
PP IKPM melihat data yang mereka butuhkan langsung di Jalakarta, sehingga Forbis, Forcreator, cabang, dan lainnya tidak
mengirim database dan laporan satu per satu. Jalakarta menjadi muara data organisasi.

## 2. Yang sudah ada
- Tenant `pusat` (hanya satu); semua anggota otomatis tercatat di sana (`arsitektur-backbone-ikpm.md`).
- Menu khusus "Ringkasan Tenant" (jumlah dan statistik anggota per tenant).
- Impor anggota Excel: templat sudah memuat NIK, stambuk, HP, email, PC IKPM; data terisi tidak ditimpa.
- Laporan Tahunan dengan versi final bertanda tangan (salinan beku).

## 3. Yang dibangun (tahap pertama)
| # | Fitur | Isi |
|---|---|---|
| 1 | Anggota lintas tenant | Lihat semua, saring per cabang/forum/marhalah, ekspor (tercatat) |
| 2 | Hanya lihat | Anggota milik tenant lain tidak bisa diubah, dihapus, atau diatur loginnya lewat Pusat |
| 3 | Impor PP | Masuk ke data bersama, terbagi ke cabang menurut kolom PC IKPM; pencocokan § 4 |
| 4 | Laporan diterima | Tenant menekan **Kirim ke PP** pada versi final; Pusat melihat yang sudah dan belum per tahun |

PP tidak melihat keuangan harian, surat, transaksi, atau draf laporan. Fitur lain belum dibahas.

Catatan butir 2: saat ini tidak ada aturan khusus untuk Pusat di menu Anggota, sehingga pengurus Pusat yang berhak
mengelola anggota kemungkinan bisa mengubah data siapa pun. Perlu diperiksa dan ditutup sebelum akun diberikan.

Butir 4 mengubah prinsip "Pusat tidak membaca data tenant lain": perlu ADR baru. Bentuknya kiriman dari tenant
(salinan), bukan Pusat membaca schema tenant.

### Butir 4: dikerjakan lebih dulu (2027-01-02), `decisions/adr-0017-laporan-dikirim-ke-pusat.md`
- Tenant cabang/forum: di halaman laporan, sesudah kedua tanda tangan, tombol **Kirim ke PP** / **Kirim ulang**.
- Pusat: menu **Laporan Tahunan** berisi daftar cabang dan forum aktif (marhalah tidak wajib), sudah/belum mengirim;
  klik nama organisasi untuk laporan tiap tahun beserta PDF-nya. Butuh akses modul `laporan`.

### Butir 1: selesai (2027-01-02)
Di menu Anggota Pusat ada filter organisasi (cabang, forum, marhalah). Daftar, status, nomor forum, dan ekspor mengikuti
keanggotaan organisasi terpilih, sama dengan yang dilihat organisasi itu. Ekspor dicatat beserta organisasinya
(`member_export_logs.org_slug`, migration 0142). Butir 2: lihat keputusan di bawah.

### Keputusan user 2027-01-02: Pusat boleh mengelola
Butir 2 (hanya lihat) **batal**. Pusat mengelola anggota seperti tenant lain (hapus = keluar dari daftar Pusat saja;
data sensitif anggota berakun tetap lewat persetujuan, ADR-0007). Ditambah: menu **PC IKPM** (tambah dan nonaktifkan
daftar resmi, dipakai bersama `/platform/cabang`; tanpa hapus) dan filter PC IKPM di daftar serta ekspor anggota.

Statistik per PC IKPM (2027-01-02): `/pc-ikpm/{id}`, memakai tampilan yang sama dengan Dashboard Anggota (`components/members/member-dashboard-view.tsx`).

Menu **Akun** (akun publik) disembunyikan untuk Pusat, halaman dan aksinya ditolak (2027-01-02).

## 4. Pencocokan berlapis saat impor (keputusan user)
Penanda: **nomor HP, email, nomor induk (stambuk), NIK**; lalu **nama** dan **tahun alumni**.
Sekarang kode baru memakai HP, WhatsApp, dan email.

| Hasil | Tindakan |
|---|---|
| Penanda sama, nama sama persis, tahun alumni tidak bertentangan | Orang yang sama: **dilengkapi** |
| Penanda sama, tetapi nama atau tahun alumni berbeda | Ditahan untuk diperiksa |
| Penanda menunjuk lebih dari satu orang | Ditahan untuk diperiksa |
| Tidak ada penanda sama, nama dan tahun alumni sama | Ditahan, ditandai "kemungkinan besar sama" |
| Tidak ada yang sama | Anggota baru |

"Nama sama persis" dibandingkan tanpa membedakan huruf besar-kecil dan spasi ganda.

**Dilengkapi, bukan ditimpa:** hanya isian yang kosong yang diisi. Data yang sudah ada diabaikan, terutama milik anggota
aktif yang mengisinya sendiri. Sudah berlaku di mesin impor: sel terisi tidak ditimpa; anggota yang punya akun tidak
diisi NIK, tanggal lahir, tahun alumni, dan kontaknya lewat impor.

### Layar periksa data ganda (keputusan user)
Baris yang ditahan diputuskan dengan satu klik, tidak digabung otomatis.
- Dua data ditampilkan **atas-bawah**: data di Jalakarta (atas), baris dari berkas (bawah), kolom sejajar.
- Yang sama dan yang berbeda ditandai; kolom kosong yang akan diisi ditandai tersendiri.
- Tombol: **Orang yang sama** (lengkapi), **Orang berbeda** (anggota baru), **Lewati**.
- Baris yang belum diputuskan tidak masuk; baris lain tetap bisa diimpor.
- Bila penanda menunjuk lebih dari satu orang, semua kandidat ditampilkan dan dipilih salah satu.

## 5. Legalitas (bukan nasihat hukum, perlu ditelaah)
Bingkainya **memberi akses**, bukan menyerahkan data. Webane penyedia dan pengelola sistem; organisasi penanggung jawab
data anggotanya; PP penerima akses.
- Surat permintaan/penunjukan dari PP.
- Perjanjian Webane–PP: data yang terlihat, pemegang akun, tujuan, larangan komersial, pengakhiran, akses teknis Webane.
- Pemberitahuan ke anggota dan tenant; Kebijakan Privasi diperbarui (UU 27/2022).
- Berita acara serah terima **akun**.
- PP menyatakan kiriman laporan lewat dashboard resmi (pedoman menyebut email).

Omzet usaha sudah diterima PP tiap tahun lewat database forum (keterangan user).

## 6. Terbuka
1. Pemegang akun Pusat, dan siapa di PP yang boleh mengekspor.
2. Anggota hasil impor PP yang belum pernah mendaftar: diberi tahu bagaimana.

## Toko di IKPM Pusat hanya pajangan (2027-01-02)

Keputusan user: semua menu Toko tampil, tidak ada yang bisa diubah. Diatur di `apps/web/lib/tenant.ts`
(`READ_ONLY_MODULES`, per tipe tenant). Bila Pusat membutuhkan Toko, hapus `toko` dari daftar itu.
Aksi yang tidak memakai izin `toko` (pengaturan toko, pencairan, pengajuan produsen) memeriksa `isReadOnly`.
