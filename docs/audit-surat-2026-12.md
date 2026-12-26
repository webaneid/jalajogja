# Audit Modul Surat — 2026-12-27

Audit baca kode, tanpa perubahan kode. Cakupan: `letters/*` (aksi + halaman), `/sign`, `/verify`,
`api/letters/[id]/generate-pdf`, `lib/letter-*`, `api/ref/tenant-members`, DDL surat.

**Diverifikasi dengan uji lokal:** S3 (skrip berjalan di Chromium), S8 (constraint database), ukuran/waktu PDF teks.
**Selebihnya dari pembacaan kode**, belum direproduksi di browser. Database lokal belum punya surat,
jadi ukuran PDF nyata (dengan gambar kop) belum terukur.

## A. Keaslian tanda tangan

| # | Tingkat | Temuan |
|---|---|---|
| S1 | Kritis | Isi, perihal, nomor, tanggal surat **tetap bisa diubah setelah ditandatangani** (`updateLetterAction` tidak memeriksa `signedAt`). `verificationHash` = hash(surat, pengurus, waktu), tanpa isi. Halaman verifikasi QR tetap "Valid" dan menampilkan data yang **baru**. Status pun bisa dikembalikan ke draf. |
| S2 | Tinggi | Menghapus surat menghapus tanda tangannya; QR pada surat yang sudah beredar menjadi "Tidak Valid". Tidak ada pembatalan/arsip wajib untuk surat bertanda tangan. Teks halaman tidak valid juga mengklaim mendeteksi modifikasi dokumen, padahal tidak. |
| S14 | Sedang | Preview di halaman tanda tangan **tertutup secara bawaan** ("Lihat Isi Surat"), hanya badan surat, dan data penerima tidak diisikan: `{{recipient.*}}` tampil **kosong** di preview, padahal terisi di PDF. |

## B. Keamanan dan kerahasiaan dokumen

| # | Tingkat | Temuan |
|---|---|---|
| S3 | Tinggi | Pengaturan surat disimpan tanpa validasi (`saveLetterConfigAction`), lalu `bodyFont`, URL kop/footer, margin masuk mentah ke HTML yang dirender Chromium **di server** dengan JavaScript aktif. Terbukti: skrip lewat `bodyFont` berjalan. Pengurus tenant (izin Edit surat) bisa membuat server membuka alamat internal (SSRF). |
| S4 | Tinggi | PDF disimpan di bucket **publik** `tenant-{slug}` (siapa pun yang punya URL bisa membaca, tanpa login). Tautan tetap hidup walau surat dihapus. Bucket `private-{slug}` sudah tersedia. |
| S5 | Sedang | Surat massal menyimpan **NIK polos** di `letters.merge_fields`, padahal NIK anggota terenkripsi. |
| S6 | Sedang | Halaman daftar/detail surat tidak membatasi level izin "Sendiri" ke surat buatannya (pembatasan hanya ada di ubah dan PDF). Perlu keputusan arti "Sendiri". |

## C. Beban PDF

| # | Tingkat | Temuan |
|---|---|---|
| P1 | Tinggi | Setiap klik "Unduh PDF" membuat berkas baru; berkas lama **tidak pernah dihapus**, juga saat surat dihapus. Penyimpanan dan backup terus membengkak. |
| P2 | Tinggi | Satu proses Chromium per permintaan, tanpa antrean, batas paralel, atau batas waktu sendiri. Beberapa klik bersamaan bisa menghabiskan memori VPS dan ikut mengganggu aplikasi. |
| P3 | Rendah | Pesan galat mentah server dikirim ke browser. |

Ukur lokal, surat teks ±2 halaman tanpa kop: ±46 KB, ±1 detik. Gambar kop/footer dipakai apa adanya
dan kemungkinan jadi penentu ukuran (belum diukur).

## D. Surat masuk (dokumentasi)

| # | Tingkat | Temuan |
|---|---|---|
| S7 | Tinggi (fitur belum ada) | **Tidak bisa mengunggah scan/PDF surat asli.** Kolom `attachment_urls` ada, tidak ada layar yang mengisinya. Arsip surat masuk hanya berupa ketikan ulang. |
| S8 | Tinggi (bug) | `letter_number` UNIQUE untuk **semua** jenis surat. Dua pengirim dengan nomor sama, atau nomor pengirim yang sama dengan nomor surat kita, ditolak dengan "Gagal menyimpan surat masuk". |
| S9 | Tinggi (bug) | Surat masuk **tidak bisa diedit** (tidak ada halaman edit). Salah ketik hanya bisa dibetulkan dengan hapus lalu catat ulang. |
| S10 | Sedang (bug) | Pencarian daftar tidak mencari **pengirim** (hanya perihal, nomor, penerima). Tidak ada filter tanggal/jenis, tidak ada paginasi. |
| F1 | Fitur belum ada | Tanggal diterima (terpisah dari tanggal surat), nomor agenda, disposisi/tindak lanjut, ekspor buku agenda. |

## E. Surat keluar dan data

| # | Tingkat | Temuan |
|---|---|---|
| S11 | Sedang | Surat massal tanpa transaksi; nomor anak selalu mulai dari `/1`, sehingga mengirim gelombang kedua dari induk yang sama gagal (nomor ganda). |
| S12 | Rendah | Nomor terpakai saat tombol "generate" ditekan (bisa melompat); dua permintaan pertama bersamaan untuk penghitung baru bisa gagal. |
| S13 | Rendah | Waktu TTD di halaman verifikasi memakai zona waktu server; tanggal awal formulir memakai UTC (sebelum pukul 07.00 WIB jadi kemarin). |
| F2 | Fitur belum ada | Riwayat siapa mengubah/menghapus surat. |

## Yang sudah benar
- Semua Server Action surat memakai `getTenantAccess` + cek izin; `signByTokenAction` mensyaratkan login sebagai pengurus pemilik slot dan `canSign`.
- Token TTD acak, kedaluwarsa 30 hari, diganti bila penandatangan diganti; slot yang sudah TTD tidak bisa dialihkan.
- Isi surat dirender dengan escaping dan sanitasi; modul dijaga izin di layout.

## Urutan perbaikan yang disarankan
1. **Keaslian + keamanan:** S1, S14 (preview, lihat bawah), S2, S3, S4, S5.
2. **Beban PDF:** P1, P2 (satu berkas per surat, hapus yang lama, antrean), P3.
3. **Surat masuk:** S7, S8, S9, S10, lalu F1.
4. **Sisanya:** S6, S11–S13, F2.

## Rencana preview sebelum tanda tangan (permintaan user 2026-12-27)
- Preview **teks**, bukan PDF (ringan, tidak menjalankan Chromium, nyaman di HP).
- Terbuka sejak awal, sebelum tombol "Tanda Tangan": nomor, tanggal, perihal, lampiran, pengirim, kepada, lalu isi lengkap.
- Isian merge field memakai fungsi yang sama dengan PDF, supaya yang dibaca = yang dicetak.
- Dikerjakan bersama S1: hash isi yang ditampilkan disimpan saat tanda tangan; bila isi sudah berubah sejak halaman dibuka, tanda tangan ditolak dan penandatangan diminta membaca ulang.

## Keputusan yang dibutuhkan
1. Surat yang sudah ditandatangani: isinya **dikunci** (saran; koreksi lewat surat baru), atau boleh diubah tetapi tanda tangan gugur?
2. PDF: disimpan **privat, satu berkas per surat** (saran), atau tidak disimpan sama sekali dan dibuat saat diminta?
3. Scan surat masuk: saran PDF/JPG/PNG, maksimal 5 MB per berkas, privat.

## Status perbaikan — paket 1 (2026-12-27)

Selesai kode: S1, S2, S3, S4, S5, S14, P1, P2, P3, ditambah dua bug yang ketemu saat dikerjakan: data penerima surat massal
(`recipient.x`) kosong di PDF, dan isian berisi kutip/baris baru merusak isi surat. Tanpa migration.
Uji: `scripts/smoke-letter-lock.ts` 16 lulus + alur browser lokal (preview, isi diubah saat dibaca = ditolak, TTD, form
terkunci, arsip, PDF privat, hapus ditolak). Skrip regresi tidak pernah dijalankan terhadap kode lama.

Perilaku baru: surat/salinan bertanda tangan tidak bisa diubah, dikembalikan ke draf, atau dihapus; tanda tangan yang sudah
dibubuhkan tidak bisa dibuang. Sidik isi hanya dibandingkan saat tanda tangan, **tidak disimpan** (rencana awal menyebut disimpan).

**Deploy:** setelah build, di `apps/web`:
`bun run --preload ./scripts/stub-server-only.ts scripts/cleanup-letter-legacy.ts` (laporan), lalu tambah `--apply`.
Tautan PDF lama yang pernah dibagikan akan mati.

## Audit Keamanan
`security-auditor`: 0 Critical, 3 High, 4 Medium, 6 Low. Diperbaiki: hapus induk massal (cascade ke salinan ber-TTD),
balapan pengalihan slot, kota surat tanpa escape, sidik isi (jenis/layout/kertas), preview (jenis, instansi penerima,
`{{signer.*}}`), injeksi merge field, izin "Sendiri" pada surat terkunci, pelepasan antrean PDF.

**Terbuka:**
- **M1 (sudah ada sebelumnya):** tampilan surat bertanda tangan masih mengikuti data terkini (jenis surat, kop, nama/jabatan
  pengurus, `{{today.*}}`, gambar media). Usul: simpan PDF final saat tanda tangan lengkap. Perlu keputusan.
- Gambar dari host lain di isi surat/kop tampil di preview tetapi tidak tercetak di PDF.
- PDF tersimpan bisa basi sampai dibuat ulang setelah tanda tangan baru.
- Pengurus nonaktif dengan `canSign` masih bisa menandatangani selama tautan berlaku.

## Rencana sisa (keputusan user 2026-12-27) — commit per paket, push setelah semua lolos

**Keputusan:** disposisi boleh banyak penerima, tiap penerima *tindak lanjut* atau *pemberitahuan*, notifikasi opsional
(tanpa / WhatsApp / email), surat bisa dipreview lewat web; berlaku juga untuk kirim surat keluar/nota (mis. SK);
kiriman massal email saja. Lihat semua: admin, ketua, sekretaris; divisi & bendahara hanya miliknya. PDF tetap bisa
dibuat ulang, satu berkas per surat, yang lama dimusnahkan.

**Migration 0117** (semua schema tenant + `create-tenant-schema.ts`): nomor unik hanya untuk surat keluar/nota;
`letters.received_date`, `letters.agenda_number`; tabel `letter_dispositions` dan `letter_events`.

| Paket | Isi |
|---|---|
| 2 Surat masuk & akses | S8 nomor ganda · S9 edit · S7 unggah scan (PDF/JPG/PNG ≤5 MB, privat, diperiksa isinya) · S10 cari pengirim, filter, paginasi · F1 tanggal terima, nomor agenda, ekspor buku agenda · S6 `getSuratScope` di daftar/detail (milik sendiri = buatan, perlu TTD, atau didisposisikan ke dia) |
| 3 Disposisi & kirim | Penerima = anggota/pengurus, maks. 10 per surat · instruksi + batas waktu · tautan `/{slug}/surat/{token}` 30 hari, dibuka dengan 4 digit terakhir HP (bila punya), 5x salah terkunci · penerima tindak lanjut bisa menandai selesai · surat massal: kirim email ke tiap penerima |
| 4 Sisa | S11 surat massal gelombang kedua & transaksi · S12 penomoran atomik · S13 zona waktu · PDF tersimpan dibuang bila isi/TTD berubah · pengurus nonaktif tidak bisa TTD · F2 riwayat perubahan |

**Tidak dikerjakan:** PDF final permanen (M1, ditunda user), surat antar-tenant.
**Uji:** `scripts/smoke-letter-*.ts` (termasuk penolakan) + alur browser; `security-auditor` sebelum push.

## Status paket 2–4 (2026-12-27) — selesai kode, belum push/deploy

Selesai: S6–S13, F1, F2, disposisi & kirim surat (tautan `/{slug}/surat/{token}`), email massal, pengurus nonaktif tidak
bisa TTD. Uji lokal: `scripts/smoke-letter-lock.ts` 23 lulus; alur browser surat masuk, unggah, disposisi, tautan + PIN,
ekspor, edit, batasan bendahara; halaman keluar/nota terbuka.

**Belum diuji:** pengiriman WhatsApp dan email sungguhan (lokal tanpa gateway/SMTP — kegagalannya dilaporkan dengan benar),
tampilan di HP, PDF dengan kop asli.

**Audit paket 2–4:** 0 Critical, 1 High, 3 Medium, 6 Low — semua diperbaiki: token tautan bocor ke pelacak GA/Pixel/GTM,
penerima non-anggota, `bulkParentId` dari klien, email massal dobel/tanpa batas, batas penerima, tautan penerima yang
sudah keluar, daftar salinan massal untuk peran "Sendiri".

**Catatan:** M1 (PDF final permanen) ditunda atas keputusan user. Log akses Nginx mencatat URL bertautan token.

## Deploy (urutan wajib)
1. Migration `0117` SEBELUM build.
2. Build + restart.
3. `scripts/cleanup-letter-legacy.ts` (laporan), lalu `--apply`.
4. Pastikan Nginx `client_max_body_size` ≥ 6m untuk unggah scan.
