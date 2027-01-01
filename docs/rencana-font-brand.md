# Rencana: Satu Font Brand untuk Website dan Dokumen

> Status: **KODE SELESAI** (2027-01-01), belum push/deploy. Pelaksanaan dan penyimpangan dari rencana: § 8.

## 1. Masalah
Ada dua pengaturan font yang tidak saling tahu, dan beberapa dokumen memaksa font sendiri.

| Keluaran | Font sekarang |
|---|---|
| Website publik | Pengaturan → Tampilan: `font` (teks), `heading_font` (judul) |
| Surat, Laporan Tahunan, Notulen | Surat → Pengaturan: `letter_config.body_font` (satu font; daftar berbeda; bawaan Times New Roman) |
| Program Kerja | Arial (dipaksa) |
| Galeri, sampul, "sekilas" Laporan; statistik anggota | Inter (dipaksa) |
| Sertifikat event | Georgia (dipaksa) |

## 2. Keputusan user
- Ada **font teks** dan **font judul**.
- **Inter** menjadi bawaan untuk semua teks.
- Tambah Google Font: **Inter, Montserrat, Plus Jakarta Sans** (Inter dan Plus Jakarta Sans sudah ada di website, belum di
  dokumen; Montserrat baru sama sekali).

- **Albert Sans** (https://fonts.google.com/specimen/Albert+Sans) wajib ada di katalog, untuk judul maupun teks, di
  website dan semua dokumen (sekarang hanya ada di website).

## 3. Rancangan

### 3.1 Satu katalog
`lib/fonts.ts` — satu daftar dipakai Tampilan, Surat, website, editor, dan PDF. Daftar judul = daftar teks:
Inter (bawaan), Montserrat, Plus Jakarta Sans, Albert Sans, DM Sans, Geist, Nunito, Poppins, Philosopher, Lora,
Open Sans, Times New Roman, Georgia, Arial. Tidak ada pilihan lama yang dihapus.

**Keputusan user 2027-01-01: satu sumber untuk judul dan teks, dimuat hanya bila dipakai.**
- Katalog menggantikan 7 daftar yang ada sekarang (pilihan teks dan judul di Tampilan, pemuat website, Surat →
  Pengaturan, PDF surat, editor surat, notulen) serta tautan tetap di PDF Laporan. Tidak boleh ada daftar font lain.
- Tiap font didefinisikan sekali (nama, berkas, bobot). Judul dan teks memakai berkas yang sama.
- Yang dimuat hanya font terpilih; judul = teks berarti dimuat sekali. Browser hanya mengunduh bobot yang benar-benar
  dipakai. PDF hanya menanam font dokumen itu.
- Halaman Tampilan tidak lagi memuat semua font sekaligus untuk contoh, hanya yang sedang dipilih.

### 3.2 Urutan penentuan
| Tempat | Diatur di | Bawaan |
|---|---|---|
| Brand (website + semua dokumen) | Pengaturan → Tampilan: font judul, font teks | Inter, Inter |
| Khusus dokumen (opsional) | Surat → Pengaturan: font judul, font teks | **Ikuti brand** |

Satu fungsi `documentFonts(settings)` dipakai Surat, Notulen, Laporan, Program Kerja, sertifikat, statistik. Judul
dokumen (h1–h3, judul bab, sampul) memakai font judul; isi, tabel, dan tanda tangan memakai font teks.

**Tidak ikut:** label pengiriman (keterbacaan printer thermal), email dan WhatsApp (ditentukan aplikasi penerima),
dashboard admin.

### 3.3 Berkas font disimpan sendiri
Sekarang PDF dan editor mengambil font dari Google saat dipakai, dan tiap modul punya daftar sendiri (sebagian font
tidak dimuat sama sekali lalu jatuh ke font server). Rencana: berkas font (latin, 400/600/700 + miring) disimpan di
aplikasi dan ditanam ke PDF, seperti yang sudah dilakukan label pengiriman. Hasil: editor dan PDF memakai berkas yang
sama persis (syarat pemenggalan baris dan halaman cocok), tidak bergantung pada Google saat mencetak. Semua font di
daftar berlisensi bebas (OFL); Times New Roman/Georgia/Arial tetap font sistem server.

## 4. Dokumen yang sudah ada
Ganti font menggeser baris dan halaman.

| Dokumen | Dampak | Penanganan usulan |
|---|---|---|
| Laporan Tahunan sudah ditandatangani | Tidak berubah (dibekukan) | — |
| Surat dan Notulen sudah ditandatangani | Disusun ulang saat diunduh, jadi tampilannya berubah | Simpan font pada saat tanda tangan pertama; yang lama diisi font lamanya (migration) |
| Draf | Mengikuti font baru | — |

**Tenant yang sudah menyimpan font surat:** form Surat selalu menyimpan `body_font`, jadi "memilih Times New Roman" tidak
bisa dibedakan dari "tidak pernah memilih". Usulan: Times New Roman tersimpan dianggap **ikuti brand**; pilihan lain
dipertahankan sebagai font khusus dokumen.

## 5. Tahapan
| Tahap | Isi | Bukti selesai |
|---|---|---|
| 0 | Pastikan cara PDF surat/notulen bertanda tangan disajikan; cek font tersimpan tiap tenant di produksi | daftar nyata |
| 1 | Katalog + berkas font; Tampilan dan website memakainya | tiap font tampil; jaringan hanya memuat font terpilih |
| 2 | Bekukan font dokumen yang sudah ditandatangani | surat lama identik sebelum/sesudah |
| 3 | Surat (pengaturan "Ikuti brand" + judul/teks), editor, PDF | pemenggalan halaman editor = PDF, tiap font |
| 4 | Notulen, Laporan, Program Kerja, sertifikat, statistik | contoh PDF tiap modul dilihat mata |
| 5 | Type check, build, audit keamanan, dokumen | — |

Tahap 2 harus selesai sebelum tahap 3 dipasang di server.

## 6. Usulan terpisah (belum disetujui)
Pindahkan **Website** (menu, beranda, header, footer) dan **SEO** dari Pengaturan ke modul Website, alamat lama dialihkan,
hak akses tetap "website". Tampilan tetap di Pengaturan karena berlaku global. Perlu mengubah aturan "satu halaman
settings" di CLAUDE.md (praktiknya sudah begitu untuk Anggota, Toko, Donasi, Event).

**Dikerjakan 2027-01-01 (disetujui user):** Website → Pengaturan kini berisi tab Tampilan, Menu, Sidebar, SEO, Pelacakan
(`/app/{slug}/website/pengaturan/*`); `/settings/website` dan `/settings/seo` dialihkan. SEO dan Pelacakan tetap hanya
pemilik/ketua.

## 7. Risiko
- Surat dengan tata letak ketat (satu halaman pas) bisa menjadi dua halaman dengan font lebih lebar (Montserrat, Poppins).
- Ukuran aplikasi bertambah beberapa MB karena berkas font.

## 8. Pelaksanaan (2027-01-01)
- Katalog: `lib/fonts.ts` (satu-satunya). Berkas latin di `public/fonts` (±1,4 MB, dari Fontsource, OFL).
- PDF: `renderLetterPdf` melayani `url("/fonts/…")` langsung dari berkas server; tidak bergantung pada Google.
  Middleware mengecualikan `fonts/`; `next.config.ts` memberi izin lintas asal (pratinjau sampul berbingkai).
- Pembekuan: bukan di jalur tanda tangan, melainkan saat pengaturan font disimpan
  (`lib/document-fonts.server.ts`), ditambah pengisian awal migration **0137** (kolom `doc_fonts`).
- Pilihan dokumen: `letter_config.doc_heading_font` / `doc_body_font` ("" = ikuti brand).
- Sertifikat event kini memakai perender PDF yang sama.
- Uji: `scripts/smoke-fonts.ts` (dengan Node) dan uji browser pada build produksi (15 pemeriksaan).
- Belum diuji: sertifikat event, notulen dibekukan lewat tampilan, HP sungguhan.

**Deploy:** migration 0137 tepat sebelum kode, sekali saja sebelum ada yang menyimpan pengaturan font.
