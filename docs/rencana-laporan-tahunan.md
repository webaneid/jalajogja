# Rencana Modul Laporan Tahunan

Status: **ANALISA + USULAN** (2026-12-27). Belum ada kode. Menunggu koreksi user.

Sumber: Pedoman Penyusunan dan Format Laporan Tahunan PC, PCI, dan Forum IKPM Gontor (PP IKPM, SK 81/Kep./PP-IKPM-j/XI/2026,
12 November 2026). Berkas asli di `docs/modullaporan/` (sengaja di `.gitignore`).

## 1. Susunan laporan (mengikuti contoh format di pedoman, hal. 26–40)

| Bagian | Isi |
|---|---|
| Sampul | "Laporan Tahunan", tingkat + nama wilayah, logo, daerah + tanggal penyusunan, tahun |
| Kop surat | Di tiap halaman |
| BAB I Pendahuluan | Latar belakang, maksud dan tujuan, periode pelaporan (bulan–bulan) |
| BAB II Profil | A. Identitas (nama, lingkup daerah, alamat sekretariat, ketua, sekretaris, bendahara, masa khidmat, jumlah anggota, kontak) B. Struktur kepengurusan C. Data keanggotaan (6 baris) |
| BAB III Lima Program Pokok | Tiap program: pengantar, tabel kegiatan, evaluasi |
| BAB IV Administrasi | A. Kondisi administrasi (7 komponen) B. Koordinasi dengan PP C. Keuangan D. Rapat dan pertemuan |
| BAB V Evaluasi + RTL | Capaian, kendala, rencana tindak lanjut (tabel), rekomendasi ke PP |
| BAB VI Penutup | + tanda tangan Ketua dan Sekretaris + stempel |
| Lampiran | Foto kegiatan, SK pengurus, rekap keuangan/iuran, notula, data pendukung |

### Lima Program Pokok (RENSTRA 2024–2029) dan kolom tabelnya

| Program | Kolom tabel kegiatan |
|---|---|
| I. Silaturahim dan Jaringan Anggota | Nama, waktu+tempat, peserta, jumlah, capaian, dokumentasi |
| II. Pembinaan dan Pengembangan SDM | + bidang pembinaan |
| III. Kesejahteraan Anggota | Nama, waktu+tempat, bentuk bantuan, penerima, jumlah penerima, sumber dana, dokumentasi |
| IV. Kontribusi terhadap PMDG | Bentuk kontribusi (langsung/tidak langsung), waktu, penerima, bentuk dukungan, nilai, capaian, dokumentasi |
| V. Pendidikan dan Masyarakat | Bidang (Pendidikan, Dakwah+Sosbud, Ekonomi, Layanan Informasi, Keputrian), bentuk kegiatan, sasaran, waktu+tempat, capaian, dokumentasi |

### Aturan wajib dari pedoman
- Minimal satu kegiatan di tiap program. Bila kosong: tulis "Belum Terlaksana" + alasan.
- Keluaran **PDF**, kop resmi, tanda tangan Ketua + Sekretaris, stempel.
- Nama berkas: `LAPORAN TAHUNAN_PC|PCI|FORUM_NAMA WILAYAH_TAHUN`.
- Dikirim ke email resmi PP IKPM.

### Ketidakjelasan di pedoman (perlu dikonfirmasi ke PP, jangan ditebak)
1. Tabel Data Keanggotaan punya baris "Total", padahal barisnya saling tumpang tindih. Usul: tidak dijumlahkan.
2. Judul menyebut Forum, tetapi diktum KESATU/KEDUA SK hanya menyebut PC dan PCI.
3. Batas waktu pengumpulan tidak disebut.
4. Angkatan/marhalah tidak disebut sama sekali.

## 2. Peta data: sudah ada vs belum

Dicek ke skema database (`packages/db/src/schema`), bukan uji data nyata.

| Kebutuhan | Keadaan | Sumber / celah |
|---|---|---|
| Nama, alamat, kontak, logo | Ada | Settings, `tenants` |
| Ketua/Sekretaris/Bendahara, struktur, masa khidmat | Ada | `officers`, `divisions` |
| Lingkup daerah / wilayah kerja | **Sebagian** | Hanya kota/provinsi cabang resmi; perlu daftar kab/kota wilayah kerja |
| Anggota terdata, anggota baru | Ada, dengan catatan | `tenant_memberships`; "baru" = baru **dimasukkan** ke aplikasi |
| Anggota aktif | **Perlu definisi** | Kolom status ada, arti "aktif" belum disepakati |
| Domisili dalam/luar wilayah | Sebagian | Alamat rumah anggota; butuh wilayah kerja |
| Anggota yang berubah datanya | **Lemah** | Tidak ada riwayat perubahan umum; hanya `updated_at` |
| Jumlah alumni di daerah | **Tidak ada** | Isian manual |
| Kegiatan 5 program | **Belum** | `events` untuk acara bertiket; tanpa program pokok, capaian, evaluasi, penerima, sumber dana |
| Program kerja / rencana | **Belum** | — |
| Rapat + notula | **Belum** | — |
| Surat masuk/keluar | Ada | `letters`; surat lama belum terarsip |
| Arsip dokumen | Ada | Modul Dokumen |
| Pesantren alumni, pebisnis alumni | Ada | `pesantren`, `member_businesses` |
| Media komunikasi resmi | Ada | Website, media sosial, jumlah pos |
| Keuangan 8 baris | **Sebagian** | Jurnal ada; akun bawaan kasar (4100 iuran, 4200 donasi, 4300 usaha, 4400 event; 5100–5300 beban). Perlu pemetaan akun → baris laporan, saldo awal, impor Excel |
| Kontribusi wakaf/infak | Sebagian | Campaign donasi + pengeluaran; penerima Pondok tidak ditandai |
| Koordinasi PP, evaluasi, kendala, rekomendasi | Manual | Isian teks |
| Kop, tanda tangan, PDF | Ada | Infrastruktur modul Surat |
| Grafik, baca Excel | Ada | `recharts`, `xlsx` |

## 3. Usulan modul

### 3a. Modul baru "Program & Kegiatan" (tulang punggung)
Satu formulir ringkas, nyaman di HP, tiga jenis:
- **Kegiatan**: pilih Program Pokok → kolom tambahan mengikuti tabel di atas. Foto langsung. Opsional tautkan Acara (jumlah hadir dari check-in) dan pengeluaran (biaya).
- **Rapat**: jenis (kerja/pengurus/anggota/lain), peserta, hasil, notula.
- **Rencana**: program pokok, rencana, sasaran, waktu, indikator. Tahun berikutnya rencana bisa ditandai terlaksana → realisasi.

Siklus: rencana tahun ini → kegiatan → evaluasi → BAB V → rencana tahun depan.

### 3b. Penyempurnaan modul lama
- Keuangan: templat Excel (tanggal, uraian, kategori laporan, masuk, keluar) + pratinjau sebelum impor; saldo awal; pemetaan akun.
  Risiko: transaksi yang sudah tercatat otomatis di aplikasi bisa **terhitung dua kali** bila ikut diimpor.
- Surat: unggah cepat arsip surat lama (berkas, tanggal, nomor, perihal).
- Anggota: wilayah kerja, definisi aktif, statistik.

### 3c. Modul "Laporan Tahunan"
- Satu laporan per tahun/periode; daftar kelengkapan ("Program III masih kosong").
- Angka otomatis **selalu bisa ditimpa manual**, dengan tanda asalnya.
- Narasi diberi draf dari data, bisa diubah.
- Saat difinalkan, angka **dibekukan** (laporan lama tidak berubah; dasar perbandingan antartahun).
- Tanda tangan, stempel, PDF, nama berkas sesuai pedoman.
- Nama penerima bantuan sosial tidak dicetak, hanya jumlah.

## 4. Tampilan
- Badan laporan setia pada format PP (tabel resmi). Tambahan: 1–2 halaman "Sekilas Tahun Ini" berupa infografis.
- Infografis: angka kunci, jumlah kegiatan per program, komposisi pemasukan/pengeluaran, galeri foto.
- Grafik anggota: (1) sebaran per **tahun lulus** (bisa dari data sekarang), (2) pertumbuhan terdata per bulan/tahun — hanya bermakna sejak
  aplikasi dipakai; impor massal akan tampak sebagai lonjakan.
- Dokumentasi: tiap kegiatan punya halaman tautan publik + QR di PDF.
- DOCX: bukan tahap awal. Pedoman meminta PDF; desain infografis sulit dipertahankan di DOCX.

## 5. Tahapan usulan
Konteks: laporan tahun 2026 akan disusun sekitar awal 2027, sementara data kegiatan 2026 belum ada di aplikasi. Jadi **isian manual harus
menjadi jalur utama sejak tahap 1**.

1. Laporan Tahunan + isian Kegiatan dan Rapat + data otomatis (profil, pengurus, anggota, pesantren, usaha) + keuangan isian manual 8 baris
   + PDF resmi + sampul. Laporan 2026 sudah bisa dibuat.
2. Program Kerja (rencana → realisasi), tautan Acara dan Keuangan, impor Excel, arsip surat.
3. Infografis lanjutan, perbandingan antartahun, setor laporan ke tenant IKPM Pusat + rekap PP, DOCX bila masih perlu.

## 6. Keputusan user (2026-12-27)
- Organisasi resmi IKPM hanya **Forum** dan **IKPM Cabang**. Marhalah bukan organisasi resmi → modul laporan tidak tampil di tenant marhalah.
- Pemakai pertama: **forbis** (forum). Tenant resmi lain: forcreator (forum), PC IKPM Jogjakarta (cabang).
- Target: laporan **2026**, batas kumpul **20 Januari 2027** (info user, "katanya").
- **Anggota aktif = anggota yang punya Nomor Keanggotaan forum** (`tenant_memberships.membership_number`), sudah klaim akun ataupun belum
  ("Pending Claim" tetap dihitung). Tanpa nomor tidak dihitung. Asumsi saya: yang ditangguhkan/ditolak tidak dihitung walau bernomor.
  Untuk cabang, nomor induk mana yang dipakai belum ditanyakan.
- DOCX belakangan. Contoh laporan bendahara menyusul.

## 7. Rancangan tahap 1 (menunggu persetujuan sebelum kode)

### Bedanya Forum dan Cabang
Format sama; judul, kop, dan identitas mengikuti tipe tenant. Untuk forum, baris "alumni di daerah" dan "di dalam/luar wilayah kerja"
tidak punya arti (forum tidak berbasis wilayah): tetap ditampilkan sesuai format, diisi "-", bisa ditimpa manual.

### Data baru (migration 0120, schema tenant + `create-tenant-schema.ts`)
- `activities`: jenis (kegiatan|rapat), program pokok 1–5 (kosong untuk rapat), judul, tanggal mulai/selesai, tempat, sasaran/peserta,
  jumlah, capaian, `detail` JSON (kolom khusus per program; jenis rapat + keputusan), foto, tautan dokumentasi, tautan acara (opsional),
  pembuat.
- `annual_reports`: tahun (unik), periode, status draft|final, `content` JSON (narasi, evaluasi per program, keuangan 8 baris,
  administrasi, rencana tindak lanjut, angka yang ditimpa), `snapshot` JSON (dibekukan saat final).
Rencana tindak lanjut tahap 1 cukup di dalam laporan; modul Program Kerja terpisah menyusul bila diperlukan.

### Hak akses (modul baru `laporan`)
Owner, ketua, sekretaris: penuh. Bendahara: ubah (isi kegiatan dan keuangan, tanpa hapus). Peran kustom: diatur di matriks.

### Urutan
| Langkah | Isi | Hasil yang bisa dipakai |
|---|---|---|
| T1 | Menu Laporan Tahunan → Kegiatan dan Rapat (input + foto) | Pengurus Forbis mulai mengisi data 2026. **Deploy lebih dulu** |
| T2 | Halaman laporan: data otomatis, narasi, keuangan manual, rencana, daftar kelengkapan | Laporan bisa dilengkapi |
| T3 | PDF resmi + sampul + halaman infografis + nama berkas | Laporan bisa dicetak, ditandatangani, dikirim |
| T4 | Impor Excel bendahara (setelah contoh diterima), tanda tangan digital | Penyempurnaan |

Tanda tangan di T3: ruang tanda tangan + stempel (basah). Digital menyusul di T4.

## 8. Temuan dari rekap Forbis Des 2024 – Okt 2025 (2026-12-27)
Berkas: `docs/modullaporan/Rekap Kegiatan FORBIS.pdf` (tidak masuk git). 12 kegiatan, berupa cerita + foto; tanpa jumlah peserta,
capaian, evaluasi, keuangan. Program II dan III (untuk anggota) tidak terlihat ada kegiatan.
Dampak rancangan tahap 1: tambah kolom `story` (cerita singkat); jenis rapat boleh diberi program pokok (opsional).
Persetujuan user untuk mulai tahap 1: 2026-12-27.

## 9. Status tahap 1 (2026-12-27): KODE SELESAI, belum commit/push/deploy
- Menu "Laporan Tahunan" (cabang + forum): `/app/{slug}/laporan/kegiatan` — daftar per tahun + kelengkapan 5 program, tambah/ubah/hapus,
  foto (maks 12) dari Media Library. Aturan isian di `apps/web/lib/activities.ts`.
- Migration **0120_laporan_kegiatan.sql** (wajib sebelum kode). Lokal sudah dijalankan.
- Izin modul `laporan`: owner/ketua/sekretaris penuh, bendahara ubah; peran kustom lama = tidak ada akses sampai diatur.
- Perubahan dari rancangan § 7: `annual_reports` dibuat di tahap 2 (migration tersendiri); tautan acara ditunda ke tahap 2.
- Diuji di browser lokal (forcreator): tambah Program IV + 2 foto, buka ulang, hapus. **Belum diuji:** jenis Rapat, unggah foto baru,
  layar HP, peran bendahara/kustom, build produksi.

## 10. Laporan per tahun + isian + PDF (2026-12-27, belum commit/push/deploy)

**Keputusan user:** laporan dibuat per tahun lewat "Buat Laporan"; kegiatan dan semua isian ada di dalamnya. Deploy
ditahan sampai user puas.

- Tabel `annual_reports` (migration **0120_laporan_tahunan**, menggantikan nama `0120_laporan_kegiatan`): `year` unik,
  periode, `content` = `{fields, plans}`. Kolom `status`/`snapshot` dari § 7 BELUM dibuat (menyusul kalau laporan perlu dibekukan).
- Kegiatan tidak diikat ke laporan: laporan menampilkan kegiatan yang tanggalnya masuk periode.
- Isian: `lib/report-fields.ts`. Yang tersimpan hanya nilai yang berbeda dari otomatis (`lib/report-data.server.ts`).
- Keuangan diisi manual (saldo awal + 7 baris pedoman); tidak mengambil jurnal.
- PDF: `lib/report-html.ts`, rute `/api/reports/[id]/pdf?slug=`. Sampul (foto = foto kegiatan pertama), Sekilas, BAB I–VI,
  lampiran. Nama berkas `LAPORAN TAHUNAN_FORUM|PC_NAMA_TAHUN.pdf`. Kop memakai kop surat bila ada.
- **Sudah diuji (lokal, forcreator):** buat laporan, simpan isian, render 11 halaman, rute 200/404/403.
- **Belum diuji:** tenant cabang, tampilan HP, peran bendahara/kustom, tambah kegiatan lewat formulir baru, build produksi.
- **Terbuka:** definisi anggota aktif cabang (sementara: status aktif); pilih foto sampul; impor Excel bendahara;
  tanda tangan digital; DOCX.
- Data contoh berlabel "(Contoh)" ada di DB lokal forcreator (laporan 2026), hapus bila tak perlu.

## 11. Editor Tiptap + pengaturan kertas Surat (2026-12-27)

**Permintaan user:** semua editor teks memakai Tiptap (boleh tanpa tampilan kertas), pengaturannya diambil dari Surat
karena ukuran kop dan footer sudah disesuaikan dengan pengaturan itu.

- `components/reports/rich-field.tsx`: toolbar `DocumentToolbar compact` + `documentBodyCss`; lebar ketik = kertas − margin.
  Dipakai semua isian panjang laporan serta Hasil dan Cerita kegiatan/rapat. Editor modul lain tidak diubah.
- `lib/page-settings.ts`: kertas, margin, huruf, kop, footer, jarak dari `letter_config`. PDF laporan memakai cara susun
  yang sama dengan Surat; kop teks dipakai bersama (`renderTextKop` di `lib/letter-parts.ts`).
- `lib/rich-text.ts`: isian disimpan sebagai JSON Tiptap (teks lama tetap terbaca); terlalu panjang = ditolak, tidak dipotong.
- Keterbatasan: bila footer gambar dipakai, PDF tidak bernomor halaman (margin bawah 0).

## 12. Gambaran Anggota (2026-12-27)

**Permintaan user:** diagram dengan persentase — pertumbuhan per tahun sejak forum berdiri, jenis kelamin, sektor usaha,
bidang usaha, omzet, provinsi, anggota baru 2026.

- `lib/member-stats.ts`: hitungan + HTML diagram, dipakai PDF (BAB II bagian D) dan tab Profil.
- Tahun bergabung dibaca dari **nomor anggota forum** (`2017.00002` = 2017); tanpa nomor memakai tanggal gabung/data.
  "Anggota baru" mengikuti tahun itu (bukan tanggal impor). Anggota yang bergabung setelah tahun laporan tidak dihitung.
- Sektor/bidang: satu anggota dihitung sekali per sektor/bidang. Omzet: yang tertinggi per anggota. Persentase
  sektor/bidang/omzet memakai anggota yang mengisi (cakupannya ditulis); jenis kelamin/provinsi memakai semua anggota.
- Omzet hanya tampil sebagai gabungan (tanpa nama).

## 13. Lampiran dokumentasi (2026-12-27)

- `lib/report-gallery.ts`: satu kartu bernomor per kegiatan (label program, judul, tanggal, peserta, foto, cerita,
  capaian). Susunan: 1 foto = foto + teks di samping; 2 = sejajar; 3–4 = satu besar + tumpukan; 5+ = baris rata.
  Kolom "Dok." di tabel BAB III menunjuk nomor kartu ("Foto 02").
- `lib/report-photos.server.ts`: foto diperkecil ke JPEG (900px) sebelum dicetak — WebP membengkak di Chromium
  (13 foto: 6,2 MB → 1,1 MB). Foto pertama kegiatan jadi foto besar; foto kegiatan pertama jadi sampul.
- Diuji: 1, 2, 3, 4, 7, 12 foto melebar. Belum diuji: foto tegak.

## 14. Sampul (2026-12-27)

- Tab **Sampul**: tiga desain (Blok, Foto Penuh, Editorial) + Sampul Sendiri (unggah gambar jadi), dengan pratinjau.
  Teks bisa diedit, foto dipilih dari Media Library (bawaan: foto kegiatan pertama), fokus foto digeser mendatar.
- `lib/report-cover.ts` satu sumber HTML/CSS untuk pratinjau dan PDF. Pilihan disimpan di `content.cover`
  (tanpa migration baru).
- Unggahan: `POST /api/reports/[id]/cover`, maks. 15 MB, diolah ulang Sharp, maks. 2480 px, tercatat di Media Library.
  Ukuran ideal A4: 2480 × 3508 px (mengikuti kertas Surat).
- Sebagian media tidak punya varian `large` dan `original`-nya persegi: sampul memakai `large ?? medium ?? path`.

## 15. Kaki halaman dan penyebutan organisasi (2026-12-27)

- Gambar footer Surat **tidak** dipakai di Laporan (menggantikan § 11): kaki halaman = garis warna organisasi, nama
  organisasi, dan lencana nomor halaman. Sampul tanpa nomor. Kop Surat tetap dipakai.
- Jangan menambahkan kata "Forum"/"Pimpinan Cabang" di depan nama organisasi (nama sudah memuatnya, dan tidak semua
  tenant forum). Nama berkas PDF tetap format pedoman `FORUM|PC`, tanpa mengulang kata itu.

## Bab B "Struktur Kepengurusan" per divisi (diminta 2026-12-30)
Tabel No / Jabatan / Nama dengan baris judul per divisi. Urutan sama dengan susunan publik
(`rencana-pengurus-periode.md` § 14): tanpa divisi dulu, lalu nomor urut divisi; koordinator paling depan.

## Lampiran rincian keuangan (diminta 2026-12-30)
Keuangan laporan tetap **diisi manual**; sinkron dengan jurnal dibahas setelah awal 2027.
1. Tab Administrasi: rincian kategori pemasukan dan pengeluaran (nama + jumlah), rekap bulanan (masuk + keluar per
   bulan masa laporan). Surplus, saldo berjalan, dan total dihitung otomatis dari Saldo Awal Tahun.
2. PDF: lampiran "REKAP KEUANGAN", hanya bila ada isian. Tabel 8 baris di BAB IV tidak berubah.
3. Disimpan di `annual_reports.content.finance` (JSON, tanpa migration), disaring server di `cleanPatch`.

## Kategori IKPM pada rincian keuangan (disetujui 2026-12-30)
1. Tiap baris rincian: uraian bebas + **kategori** + jumlah. Pemasukan memilih 1 dari 4 baris pedoman, pengeluaran 1 dari 3.
   Kategori wajib (ditolak server). Saldo Awal Tahun tetap diketik.
2. Sisi yang punya baris berkategori (pemasukan/pengeluaran, sendiri-sendiri): kolom pedoman sisi itu **dihitung** dari
   rincian dan terkunci. Sisi tanpa rincian tetap manual. Angka manual tidak dihapus, hanya tidak dipakai.
3. Satu fungsi (`financeAmounts`) dipakai form, ringkasan, grafik, dan tabel BAB IV.
4. Lampiran PDF: rincian dikelompokkan per kategori + subtotal. Rekap Bulanan tidak berubah (isian terpisah).
5. Tanpa migration (`content.finance`). Di luar cakupan: sinkron jurnal.

Pemeriksaan 2026-12-30: type-check + build bersih; `smoke-report-finance` lulus; `e2e-work-program` 51/0; form dilihat di
1440px dan 390px, PDF dilihat. Keamanan (inline): izin simpan tidak berubah (Laporan `canEdit`), kategori disaring ke daftar
pedoman di server dan baris tanpa kategori ditolak, keluaran PDF di-escape. Tidak menyentuh auth/upload.

## Tanda tangan digital Ketua dan Sekretaris (diminta 2027-01-01)

**Permintaan user:** laporan ditandatangani digital; boleh disertai coretan tanda tangan; di dokumen tampil QR saja.

### Rancangan
1. Data laporan selalu hidup (anggota, kegiatan), jadi tidak bisa ditandatangani apa adanya. **Finalkan** = dokumen
   dibekukan (HTML PDF disimpan) dan dua penanda tangan dipilih dari pengurus periode laporan (bawaan: yang berjabatan
   Ketua dan Sekretaris).
2. **Salin tautan** per penanda → ia masuk dengan akunnya sendiri → melihat PDF → menggambar coretan (boleh dilewati) →
   Tanda Tangani. Pola sama dengan Notulensi; tautan berlaku 30 hari, diperbarui saat disalin lagi.
3. PDF: kolom tanda tangan berisi **QR saja** (warna primer) + nama dan jabatan penanda. Coretan TIDAK dicetak; tampil
   di halaman verifikasi **hanya untuk pengurus tenant yang login**.
4. **Buka kembali** = dokumen beku dan kedua tanda tangan dihapus; QR lama menjadi tidak valid.
5. Selama final: isian dan sampul tidak bisa diubah, laporan tidak bisa dihapus. Perubahan kegiatan atau anggota di modul
   lain tidak mengubah PDF final.

Keputusan user 2027-01-01: coretan hanya untuk pengurus yang login; tanpa login atau bukan pengurus tidak ditampilkan
(`getTenantAccess`, jadi mencakup semua akun berakses dashboard, termasuk staf).

### Data (migration 0134, schema tenant + `create-tenant-schema.ts`)
- `report_finals`: `report_id` (PK, FK cascade), `html` (daftar surat ditandai; dibuang untuk pembaca tanpa akses semua
  surat), `paper`, `filename`, `finalized_at`, `finalized_by`. Tabel terpisah supaya daftar laporan tidak memuat dokumen besar.
- `report_signatures`: `report_id`, `role` (ketua|sekretaris), `member_id`, `name`, `position`, `token`, `token_expires_at`,
  `signed_at`, `verification_hash`, `drawing` (PNG base64, diolah ulang server, maks. 200 KB). Unik `(report_id, role)`.
  Coretan disimpan di DB, bukan bucket (bucket tenant bisa dibaca publik).

### Hak akses
| Aksi | Siapa |
|---|---|
| Finalkan, salin tautan, buka kembali | Laporan **ubah**; finalkan juga butuh akses semua surat (dokumen memuat daftar surat) |
| Baca PDF lewat tautan dan tanda tangan | Hanya akun anggota yang ditunjuk (tidak perlu akses dashboard) |
| Verifikasi QR | Publik: tahun laporan, nama, jabatan, waktu. Coretan: hanya pengurus yang login |

### Risiko
- Coretan di halaman verifikasi masih bisa disalin oleh pengurus yang login.
- Dokumen beku tidak ikut perbaikan tampilan PDF sesudahnya (buka kembali lalu finalkan ulang).

### Di luar cakupan
Stempel, tanda tangan PP, tautan bagikan publik, DOCX.

### Uji
`scripts/smoke-report-sign.ts` (DB lokal): finalkan tanpa izin ditolak; pengurus tenant lain ditolak; akun lain tidak bisa
menandatangani; tanda tangan ganda ditolak; isian tidak bisa disimpan saat final; coretan bukan PNG ditolak; buka kembali
membuat hash tidak valid. Lalu uji browser dan audit keamanan.

### Status (2027-01-01): selesai, commit lokal
Migration **0134 wajib sebelum kode**. Logo dan gambar kop ikut dibekukan sebagai data di dalam dokumen.
Diuji: `smoke-report-sign.ts` (29 pengecekan), DDL tenant baru, `type-check`, `build`; browser lokal: finalkan, salin
tautan, coretan, tanda tangan, halaman verifikasi, PDF (QR saja), lebar HP, rute PDF tanpa login 403. **Belum diuji:**
login lewat tautan dari HP asli, tanda tangan Ketua (akun lain), produksi.

## Audit Keamanan (tanda tangan digital, 2027-01-01, `security-auditor`)
0 Critical · 1 High · 0 Medium · 3 Low. `bun audit`: tidak berubah (1 moderate, 1 low).
- **High, diperbaiki:** tabel "instansi yang berkomunikasi" di rekap surat ikut tersaji pada PDF final ke pembaca tanpa
  akses semua surat. Kini ditandai dan dibuang; uji menambah surat contoh dan sempat gagal sebelum perbaikan.
- Low, diperbaiki: gambar dokumen beku masih lewat URL; `signLink` bisa melempar error saat bersamaan.
- **Low, ditangani kemudian** (lihat "QR diikat ke angka dokumen"): QR tidak terikat pada isi dokumen (QR asli bisa ditempel ke PDF yang diubah). Bila perlu: tampilkan
  ringkasan (mis. saldo akhir) atau sidik dokumen di halaman verifikasi.
- Catatan desain: penanda membaca dokumen lengkap (termasuk daftar surat); "Buka kembali" boleh oleh siapa pun dengan
  Laporan ubah (termasuk bendahara) dan tidak meninggalkan jejak.

## QR diikat ke angka dokumen (2027-01-01)

**Masalah:** QR hanya membuktikan siapa menandatangani dan kapan. QR asli bisa ditempel ke PDF yang angkanya diubah.
**Keputusan user:** angka keuangan boleh tampil bagi siapa pun yang memindai.

- Saat difinalkan, ringkasan (pemasukan, pengeluaran, saldo akhir) ikut dibekukan: `report_finals.summary` (jsonb,
  migration **0136, wajib sebelum kode**). Sumbernya data yang sama dengan PDF.
- Halaman verifikasi menampilkannya untuk dicocokkan dengan dokumen di tangan. Keuangan kosong = ditulis "tidak diisi".
- Pengurus berizin baca Laporan mendapat tombol **Lihat dokumen asli** (rute PDF yang ada; hak akses tidak berubah,
  daftar surat tetap dibuang bila tidak berhak).
- Laporan yang sudah final sebelum 0136 tidak punya ringkasan: buka kembali, finalkan, tanda tangani ulang.
- **Batas:** perubahan narasi hanya ketahuan dengan membandingkan ke dokumen asli.

Status: selesai, commit lokal. Diuji: `smoke-report-sign.ts` (termasuk ringkasan), browser lokal halaman verifikasi
sebagai umum dan pengurus. Belum diuji: pengurus tanpa akses Laporan di browser, dan DDL tenant baru.

## Kunci hanya setelah ditandatangani (2027-01-01, menggantikan aturan kunci di atas)

**Keputusan user:** selama belum ada tanda tangan, laporan tetap bisa diubah kapan pun; tanda tangan bisa dicabut lalu
laporan diubah lagi. Tombol "Finalkan" menjadi **Minta Tanda Tangan**.

| Keadaan | Isian, sampul, hapus | Dokumen |
|---|---|---|
| Belum diminta | bebas | disusun langsung |
| Diminta, belum ada tanda tangan | bebas; tautan tetap berlaku | `refreshDraft` menyusun ulang saat halaman tanda tangan dibuka, saat PDF dibuka pengurus, dan saat menandatangani. Bila berubah, versi naik dan penanda diminta memuat ulang |
| Sudah ada minimal satu tanda tangan | terkunci | beku |

- **Cabut tanda tangan** (izin Laporan ubah): semua tanda tangan, coretan, dan QR dihapus; penanda dan tautan tetap.
- **Batalkan permintaan** (hanya sebelum ada tanda tangan): untuk mengganti penanda.
- Tanpa migration tambahan.

Status: selesai, commit lokal. Uji `smoke-report-sign.ts` (40 cek) + browser lokal: cabut, halaman tanda tangan menyusun
versi terbaru, tanda tangan ulang. Susunan dokumen terbukti sama persis untuk data yang sama (syarat cara ini).
