# Rencana Modul Program Kerja

Status: **DISETUJUI** user 2026-12-29 (§ 12). **Tahap 1–4 selesai kode** (belum deploy).

## 1. Tujuan

Tiap divisi menyusun program kerja → disahkan ketua → dipantau dan dievaluasi di rapat → pelaksanaannya otomatis
menjadi isi Laporan Tahunan. Satu kali isi, dipakai berkali-kali.

```
Renstra (5 Program Pokok) → Program Kerja divisi → Disahkan → Pelaksanaan → Laporan Tahunan
                                                      ↑            ↓
                                                      └─ Evaluasi rapat
```

## 2. Permintaan user

1. Tiap divisi punya program kerja sendiri per periode. Yang melihat: ketua, sekretaris, superadmin (owner), dan
   divisi itu sendiri. Divisi lain tidak bisa.
2. Program kerja diajukan lalu disahkan ketua.
3. Berdasarkan Renstra sesuai standar laporan PP IKPM.
4. Bisa tahunan atau satu periode.
5. Jadi bahan evaluasi rapat: jelas kapan dilaksanakan.
6. Laporan pelaksanaan menyatu dengan formulir kegiatan Laporan Tahunan (boleh lebih rinci): foto, tautan berita
   internal, boleh unggah berkas laporan lengkap, tetapi ringkasan tetap wajib.
7. Laporan Tahunan belum dibuat tidak masalah: kegiatan masuk sendiri saat dibuat.
8. Tabel responsif standar, termasuk tampilan detail. Referensi: matriks program kerja UKM (No, Kegiatan, Tujuan,
   Target Riil, Waktu, Tempat, Peserta, Penanggung Jawab, Anggaran per sumber, Keterangan).

## 3. Acuan penyusunan

Tidak ditemukan satu format resmi yang berlaku umum untuk organisasi alumni. Susunan di bawah gabungan dari matriks
referensi user, kerangka TOR/KAK (latar belakang, tujuan, luaran, jadwal), sasaran SMART, dan siklus PDCA.
Renstra = lima Program Pokok 2024–2029 (`lib/activities.ts` `PROGRAMS`). Rincian butir Renstra di bawah lima program
itu belum ada di aplikasi; bila user punya dokumennya, bisa ditambahkan sebagai pilihan "butir Renstra".

## 4. Formulir program kerja

| Bagian | Isian | Wajib |
|---|---|---|
| Identitas | Nama program | ya |
| | Divisi (kosong = Pengurus Harian) | ya |
| | Program Pokok I–V (Renstra); tidak ada kategori lain | ya |
| | Cakupan: Tahunan (pilih tahun) atau Satu Periode | ya |
| | Prioritas: tinggi / sedang / rendah | bawaan sedang |
| Dasar | Latar belakang (editor) | tidak |
| | Tujuan | ya |
| Ukuran | Sasaran/peserta | ya |
| | Target terukur (indikator keberhasilan), mis. "hadir minimal 50 anggota" | ya |
| Pelaksanaan | Bentuk kegiatan / tahapan | tidak |
| | Jadwal: bulan mulai–selesai, teks tambahan (mis. "14 hari setelah kegiatan") | ya |
| | Berapa kali (1 = sekali; pengajian bulanan = 12) | ya, bawaan 1 |
| | Tempat | tidak |
| | Penanggung jawab: pengurus divisi itu, atau teks ("Panitia Pelaksana") | ya |
| Anggaran | Baris per sumber: Kas Organisasi, Iuran, Sponsor/Donasi, Lainnya | tidak |
| Lain | Kebutuhan/risiko, keterangan | tidak |

Anggaran adalah rencana saja; **tidak** membuat jurnal keuangan.

## 5. Siapa boleh apa

| Orang | Lihat | Isi/ubah draf | Ajukan | Sahkan / kembalikan | Lapor pelaksanaan |
|---|---|---|---|---|---|
| Owner, peran Ketua | semua divisi, semua periode | ya | ya | **ya** | ya |
| Peran Sekretaris | semua divisi, semua periode | ya | ya | tidak | ya |
| Pengurus divisi (periode aktif) | divisinya saja | ya | ya | tidak | ya |
| Pengurus tanpa divisi (periode aktif) | Pengurus Harian saja | ya | ya | tidak | ya |
| Bendahara | semua divisi, semua periode (kebutuhan anggaran) | hanya divisinya sendiri | idem | tidak | idem |
| Peran kustom, staf tanpa divisi | tidak | – | – | – | – |

- Penentu "divisi sendiri" = **jabatannya di susunan pengurus periode aktif** (`officers.division_id`), bukan matriks
  modul. Diperiksa di server pada setiap halaman, aksi, unduhan, dan PDF. ID program milik divisi lain dijawab
  "tidak ditemukan".
- Yang tidak punya akses dashboard tidak bisa membuka apa pun; ketua harus memberi akses ke anggota divisi yang akan
  mengisi.
- "Peran Ketua" = peran akses organisasi. Ketua divisi jangan diberi peran itu, nanti melihat semua.
- Periode selesai: divisi lama tidak bisa membuka lagi; owner/ketua/sekretaris/bendahara tetap melihat riwayatnya,
  hanya baca.
- Karena divisi menentukan akses, menempatkan diri sendiri atau pemilik akun dashboard ke divisi hanya bisa oleh
  owner/ketua/sekretaris.
- Keputusan ini akan dicatat sebagai ADR-0013 setelah disetujui.

## 6. Alur pengesahan

```
Draf ──ajukan──▶ Diajukan ──sahkan──▶ Disahkan
  ▲                  │                    │
  └──kembalikan──────┘      buka revisi (ketua/owner, wajib alasan)
  ▲                                       │
  └───────────────────────────────────────┘
```

- Status per program; ada tombol "Ajukan semua draf" (divisi) dan "Sahkan semua yang diajukan" (ketua).
- Diajukan dan Disahkan terkunci. Semua perpindahan dicatat (siapa, kapan, catatan).
- Ketua boleh mengesahkan programnya sendiri; tercatat.
- Pemberitahuan: angka di menu Program Kerja (Ketua/Owner: menunggu disahkan; divisi: dikembalikan atau dibuka revisi). Dashboard belum
  punya lonceng; lonceng yang ada hanya di website publik.
- Pelaksanaan hanya bisa dilaporkan untuk program yang sudah Disahkan.
- Laporan pelaksanaan bisa **diverifikasi** Sekretaris (atau Ketua/Owner). Verifikasi hanya tanda; laporan yang belum
  diverifikasi **tetap masuk** Laporan Tahunan.

## 7. Pelaksanaan → Laporan Tahunan

Tabel `activities` (isi Laporan Tahunan) **sudah** dipilih otomatis menurut tanggal. Maka laporan pelaksanaan
disimpan **di tabel itu juga**, ditambah tautan ke program kerja. Tidak ada penyalinan:

- Permintaan 7 terpenuhi sendiri: laporan yang dibuat belakangan langsung memuat kegiatannya.
- Satu program bisa punya banyak pelaksanaan (mis. 12 pengajian).
- Kegiatan tanpa program kerja tetap bisa diisi seperti sekarang; bisa ditautkan belakangan.

Formulir pelaksanaan = formulir kegiatan yang sudah ada (nama, tanggal, tempat, peserta, jumlah, capaian, cerita,
foto, kolom khusus per Program Pokok), terisi awal dari program kerja, **ditambah**:

| Tambahan | Isi |
|---|---|
| Kesesuaian target | tercapai / sebagian / tidak |
| Kendala dan tindak lanjut | teks |
| Realisasi anggaran | per sumber |
| Berita di website | pilih dari Post terbit (bisa beberapa), bukan ketik URL |
| Berkas laporan lengkap | PDF/DOCX, disimpan **privat** (bukan Media Library publik) |

Ringkasan (tanggal, peserta, capaian) wajib walau berkas diunggah. Yang masuk Laporan Tahunan hanya ringkasan, foto,
dan tautan; berkas lengkap dan anggaran tidak.

Catatan kerahasiaan: **rencana** program hanya terlihat sesuai § 5. **Pelaksanaan** menjadi bagian Laporan Tahunan,
sehingga terlihat oleh siapa pun yang punya izin modul Laporan (termasuk bendahara).

## 8. Pemantauan dan bahan rapat

- Keadaan dihitung otomatis dari jadwal dan pelaksanaan: Terjadwal, Bulan Ini, Lewat Jadwal, Berjalan (mis. 3/12),
  Selesai. Manual: Ditunda, Dibatalkan (wajib alasan).
- Halaman **Evaluasi**: saring tahun, bulan, divisi, keadaan; angka ringkas (rencana, terlaksana, lewat jadwal,
  anggaran rencana vs realisasi).
- Catatan evaluasi per program (tanggal rapat, catatan, tindak lanjut), menjadi riwayat.
- Cetak PDF matriks melintang seperti referensi (bahan rapat / lampiran pengesahan). Divisi hanya bisa mencetak
  miliknya.

## 9. Tampilan

Komponen tabel responsif baru, dipakai ulang modul lain:
- Layar lebar: tabel dengan judul kolom bertingkat (Pelaksanaan: Waktu, Tempat; Anggaran).
- HP: tiap baris menjadi kartu; tidak ada geser menyamping.
- Klik baris → halaman detail (semua isian, riwayat pengesahan, pelaksanaan, catatan evaluasi).

Menu **Program Kerja** (`/app/{slug}/program-kerja`), tampil hanya untuk orang di § 5, di semua tipe tenant termasuk
marhalah (menu Laporan Tahunan sendiri tetap hanya cabang dan forum).

Satu program = satu halaman: isian di atas, lalu di bawahnya Evaluasi, Pelaksanaan, Dokumentasi, dan Pelaporan, semua
terikat ke ID program yang sama (ditautkan, tidak disalin). Formulir harus nyaman di HP; isian panjang memakai editor
Tiptap ringan yang dipakai Laporan Tahunan (`components/reports/rich-field.tsx`).

### Ringkasan periode (ditambahkan 2026-12-29)

Menu Program Kerja untuk kerja harian; `Pengurus → Periode → (periode)` menampilkan satu periode utuh: divisi,
pengurus, program kerja, cakupan lima Program Pokok, total rencana anggaran. Datanya sama, aturan lihat sama (§ 5);
rekap hanya untuk yang melihat semua divisi. Formulir periode pindah ke `/periode/{id}/atur`. Angka terlaksana
menyusul di tahap 3.

## 10. Data (migration 0128, wajib sebelum kode)

- `work_programs`: term_id, division_id (kosong = Pengurus Harian), program (1–5), year (kosong = satu periode), kolom
  § 4, budget JSON, status, state_override, pembuat, pengaju, pengesah + waktunya.
- `work_program_logs` (migration 0129): perpindahan status.
- `activities` + `work_program_id` (ON DELETE RESTRICT), `outcome`, `obstacles`, `budget_actual`, `post_ids`,
  `attachments`.
- Program yang sudah punya pelaksanaan tidak bisa dihapus (dibatalkan saja). Divisi yang punya program tidak bisa
  dihapus.

## 11. Tahapan

| Tahap | Isi | Hasil |
|---|---|---|
| 1 | Migration, aturan akses, isi/ubah/hapus draf, tabel responsif + detail | Divisi mulai menyusun |
| 2 | Ajukan, sahkan, kembalikan, revisi, riwayat, lonceng | Program resmi |
| 3 | Laporan pelaksanaan → Laporan Tahunan: foto, berita, berkas privat | Realisasi tercatat |
| 4 | Evaluasi rapat, catatan, PDF matriks | Bahan rapat |

Tiap tahap mengikuti SOP: type-check, build, skrip uji (wajib: divisi lain **ditolak**), audit `security-auditor`,
uji browser, commit. Deploy menunggu user.

Tidak dikerjakan sekarang: hubungan ke jurnal keuangan, salin program dari periode lalu, pengisian otomatis Rencana
Tindak Lanjut BAB V dari program tahun depan, pemberitahuan WA/email.

## 12. Keputusan user (2026-12-29)

1. Bendahara melihat semua program (perlu tahu kebutuhan dana).
2. Hanya lima Program Pokok, supaya selaras dengan Renstra PP. Rapat akan punya modul sendiri setelah ini.
3. Laporan pelaksanaan diverifikasi sekretaris, tetapi yang belum diverifikasi tetap masuk Laporan Tahunan.
4. Pengesahan program oleh Ketua (dan Owner).
5. Marhalah boleh memakai Program Kerja.
6. Evaluasi, pelaksanaan, dokumentasi, dan pelaporan selalu terikat ke program kerjanya.

## Audit Keamanan

### Tahap 4 (2026-12-29, `security-auditor`): 0 Critical/High/Medium, 3 Low — semua diperbaiki
- Lepas tautan, hapus, dan unggah mengulang syarat saat menulis (tidak bisa bersilangan).
- Program dibatalkan tidak menerima tautan kegiatan.
- Lepas tautan dan hapus catatan meminta konfirmasi.

Keputusan yang diambil saat pengerjaan (bisa diubah): tunda/batalkan hanya Owner/Ketua; tautkan kegiatan lama hanya
Owner/Ketua/Sekretaris (menautkan memberi divisi hak mengubahnya).

### Uji ujung-ke-ujung (`scripts/e2e-work-program.ts`, build produksi): 33 ok
Login sungguhan Owner + dua anggota divisi, browser 1440px dan 390px, PDF matriks/evaluasi/tahunan. Ditemukan dan
diperbaiki: klik pertama sesudah editor meleset; formulir laporan bisa digeser menyamping di HP.
Belum dicoba: server VPS, ukuran kertas F4, data sungguhan yang banyak (PDF beberapa halaman).


### Tahap 3 (2026-12-29, `security-auditor`): 0 Critical, 1 High, 2 Medium, 3 Low
- **High, diperbaiki:** pemegang izin Laporan bisa mengubah/menghapus pelaksanaan divisi mana pun. Kini di Laporan
  Tahunan hanya dibaca (aksi simpan/hapus menolak baris bertaut program).
- **Medium, diperbaiki:** ekstensi berkas unduhan dipaksa `.pdf`/`.docx`.
- **Medium, diluruskan ke rencana:** aturan "terverifikasi tidak bisa dihapus divisi" tidak ada di rencana dan bisa
  dilewati; dibuang. Verifikasi = tanda saja. Penguncian bisa ditambah bila diminta.
- **Low, diperbaiki:** balapan verifikasi/hapus; batas berkas 9 MB (middleware memotong badan di 10 MB).
- **Low, dibiarkan:** foto yang dibuang tetap ada di Media Library.
- Browser (lokal): simpan laporan, unggah + unduh PDF, tolak PDF/foto palsu, tabel pelaksanaan. Belum: login anggota
  divisi, form di HP.

### Tahap 1 (2026-12-29, `security-auditor`): 0 Critical, 0 High, 1 Medium, 3 Low — semua diperbaiki
- Medium: pengelola susunan non-pimpinan bisa memindahkan diri ke divisi lain → `mayPlaceInDivision`.
- Low: isian editor bisa menyisipkan class/CSS lewat tautan dan warna → disaring di `cleanRich` (juga Laporan Tahunan).
  Isian lama yang sudah tersimpan baru tersaring saat disimpan ulang.
- Low: UPDATE/DELETE kini mengulang syarat divisi. Low: penanggung jawab nonaktif ditolak.
- Catatan: akses mengikuti status periode, bukan tanggal selesai (sesuai ADR-0013).

### Tahap 2 (2026-12-29): 0 Critical/High/Medium, 3 Low
- Diperbaiki: ajukan masal memeriksa izin semua baris sebelum status.
- Terbuka (keputusan user): draf hasil revisi masih bisa dihapus beserta riwayat pengesahannya.
- Dibiarkan: ubah/hapus tidak mengunci baris periode (jendela waktu sangat sempit).
- Browser (lokal): ajukan masal, angka menu, kembalikan, sahkan. Belum: buka revisi, login anggota divisi.

Uji: `scripts/smoke-work-program.ts`. Browser (lokal, forcreator): tambah, detail, daftar, lebar HP. Belum diuji di
browser: ubah-simpan, hapus, login sebagai anggota divisi.

## Deploy (menunggu user)

Migration **0128 → 0129 → 0130 → 0131** dijalankan berurutan SEBELUM build, masing-masing satu baris:
`docker compose exec -T postgres psql -U jalakarta -d jalakarta -v ON_ERROR_STOP=1 < packages/db/migrations/<file>`

## Belum dikerjakan
Hubungan ke jurnal keuangan, salin program dari periode lalu, isi otomatis BAB V, pemberitahuan WA/email.

## Tahap 5 — Hierarki divisi dan ACC oleh atasan (disetujui, selesai kode 2026-12-30)

Permintaan: ada Ketua Umum, Ketua 1, Ketua 2; divisi berada di bawah Ketua 1/2, dan program kerjanya disahkan
oleh Ketua atasannya. Cukup dengan "induk divisi".

Contoh susunan: Ketua Umum → Ketua 1 → Informasi dan Publikasi.

### Aturan ACC (usulan)
| Program milik | Yang boleh mengesahkan |
|---|---|
| Informasi dan Publikasi | pengurus divisi Ketua 1 (atasan), Ketua Umum, Owner |
| Ketua 1 | Ketua Umum, Owner |
| Divisi tanpa induk, atau Pengurus Harian | Ketua Umum, Owner |

- "Ketua Umum" = peran Ketua yang divisinya tidak punya induk. Selama belum ada induk, perilaku sama dengan sekarang.
- Ketua 2 tidak bisa mengesahkan divisi di bawah Ketua 1.
- Kembalikan, buka revisi, tunda, batalkan mengikuti aturan yang sama.
- Hak melihat tidak berubah (semua Ketua tetap melihat semua). Atasan divisi juga melihat divisi di bawahnya.

### Perubahan
- Form divisi: pilihan "Induk divisi" (dropdown berpencarian); daftar divisi tampil berjenjang.
- Server: tolak induk melingkar; mengubah induk hanya Owner/Ketua/Sekretaris (karena memberi hak ACC).
- `programScope` + pengesahan/badge/tombol memakai izin per divisi, bukan satu izin untuk semua.
- Tanpa migration (`divisions.parent_id` sudah ada dan sudah ikut tersalin ke periode baru).
- Uji: smoke (atasan boleh, ketua lain ditolak, induk melingkar ditolak), ujung-ke-ujung, audit keamanan.

### Audit keamanan tahap 5 (`security-auditor`, 2026-12-30): 0 Critical, 1 High, 3 Medium, 4 Low
- **High, diperbaiki:** Ketua tanpa jabatan aktif (dicopot, staf) dianggap Ketua Umum. Kini, begitu ada induk, harus
  menjabat di Pengurus Harian atau divisi tanpa induk.
- **Medium, diperbaiki:** aktif/nonaktif divisi dalam hierarki hanya Owner/Ketua/Sekretaris.
- **Medium, terbuka (keputusan user):** Ketua/Sekretaris bisa menempatkan diri di pucuk atau mengubah induk, sehingga
  menaikkan hak pengesahannya sendiri; perubahan induk belum tercatat di riwayat.
- **Medium, saat deploy:** nilai `parent_id` lama di VPS langsung berlaku — periksa dulu (harus kosong).
- **Low, diperbaiki:** jabatan di induk+anak; program bawahan di halaman periode; syarat status saat tunda.
- **Low, dibiarkan:** cek induk melingkar tidak atomik (hanya pimpinan, penelusuran tetap aman).

Ketua 1/2 harus dicatat di divisinya sendiri. Yang juga tercatat di Pengurus Harian dihitung Ketua Umum.

## Lanjutan: periode otomatis dari tanggal
Rancangan dan status: `docs/rencana-pengurus-periode.md` § 12.
