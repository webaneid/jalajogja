# Rencana — Dokumentasi Surat Masuk & Keluar

> Status 2026-12-29: tahap 1–3 SELESAI dan diuji di lokal. Belum push/deploy. Migration **0121 wajib sebelum kode**.

## 1. Tujuan
Semua surat yang benar-benar ada tercatat (termasuk sebelum aplikasi dipakai), beserta dokumennya bila ada,
supaya jumlah, jenis, dan lawan komunikasi bisa dipertanggungjawabkan.

## 2. Keputusan user
- Dokumen TIDAK wajib, boleh menyusul.
- Nota dinas tidak perlu untuk sementara.

## 3. Kondisi sekarang
- Surat masuk: catat manual ada; unggah scan hanya di halaman detail setelah disimpan.
- Surat keluar: tidak ada unggah dokumen, tidak ada form ringkas untuk surat lama.
- Laporan Tahunan menghitung surat dari `letter_date` (tanpa salinan massal), **draf ikut terhitung** (salah).

## 4. Rancangan
### 4.1 Unggah dokumen surat keluar
`/api/letters/[id]/attachments` + `ScanPanel` dipakai juga untuk `outgoing` (aturan sama: PDF/JPG/PNG,
maks. 5 MB, 10 berkas, bucket privat, jenis dicek dari isi). Boleh diunggah pada surat yang sudah
ditandatangani (isi surat tidak berubah). Tautan publik disposisi ikut menampilkan berkas tersebut.

### 4.2 Form "Catat Surat Lama" (keluar dan masuk)
- Isian: nomor asli, tanggal, tujuan/pengirim, perihal, jenis, ringkasan, dokumen (opsional, langsung di form).
- Status: keluar = Terkirim, masuk = Diterima. Tanda **"Data Lama"** (`is_archive`) — beda dari status "Diarsipkan".
- Tidak memakai penomoran otomatis, tanpa PDF buatan aplikasi, tanpa tanda tangan.
- Surat masuk lama: nomor agenda diisi manual atau kosong.
- Surat masuk baru tetap memakai form yang ada, ditambah isian dokumen di form.

### 4.3 Kontak
Pengirim/tujuan dipilih dari Kontak (Combobox, bisa tambah baru). `letters.contact_id` disimpan.
Surat lama di data yang belum punya `contact_id` dikelompokkan menurut nama (abaikan huruf besar/spasi).

### 4.4 Rekap
Menu "Rekap" di Surat, saring per tahun: jumlah masuk/keluar, per bulan, per jenis, per kontak,
jumlah tanpa dokumen. Draf dan nota dinas tidak dihitung. Surat massal = 1 surat; rekap per penerima
memakai salinannya. Laporan Tahunan memakai aturan hitung yang sama (draf dikeluarkan).

### 4.5 Penomoran
Nomor lama bisa sama dengan nomor otomatis yang akan datang (index unik). `getNextLetterNumberAction`
melewati nomor yang sudah dipakai.

### 4.6 Laporan Surat Menyurat di Laporan Tahunan (diminta user)
BAB IV mendapat bagian **Rekapitulasi Surat Menyurat** (periode laporan), bukan hanya angka total:
- total surat masuk dan keluar (termasuk Data Lama),
- grafik per bulan (masuk vs keluar),
- tabel per jenis surat,
- tabel per instansi/orang (lawan komunikasi), masuk dan keluar,
- lampiran daftar surat (buku agenda): tanggal, nomor, perihal, pengirim/tujuan.
Angkanya dari fungsi hitung yang sama dengan menu Rekap, jadi tidak bisa berbeda. Scan dokumen surat
TIDAK ikut ke PDF laporan (bisa berisi data pribadi).

## 5. Data
Migration `0121` (idempotent, semua tenant) + `create-tenant-schema.ts`:
`letters.is_archive boolean not null default false`, `letters.contact_id uuid` (FK `letter_contacts`, SET NULL).
Migration wajib sebelum kode.

## 6. Tahap
1. Unggah dokumen surat keluar.
2. Migration + form Catat Surat Lama + unggah langsung di form surat masuk.
3. Rekap + bagian Surat Menyurat di Laporan Tahunan (§ 4.6) + perbaikan hitungan draf.

Tiap tahap: type-check, security review, uji di browser lokal. Commit/push hanya atas permintaan user.

## 7. Hasil pelaksanaan
- Tambahan dari rencana: PDF Laporan hanya mencetak tabel instansi/orang dan daftar surat untuk yang boleh melihat
  SEMUA surat (bendahara punya akses Laporan tetapi surat "Sendiri").
- "Kirim Surat" tetap manual: surat keluar yang masih Draft tidak dihitung; jumlahnya diperingatkan di Rekap dan Laporan.
- Uji: type-check, build produksi (salinan terpisah), `scripts/smoke-letter-record.ts` (13) + `smoke-letter-lock.ts`,
  browser: catat/ubah/hapus Data Lama keluar & masuk, unggah, Rekap, PDF Laporan.
- Belum diuji: tampilan HP, login peran bendahara/custom di browser, unggah JPG/PNG di surat keluar.

## Audit Keamanan
2026-12-29, subagent `security-auditor`: 0 Critical/High/Medium, 2 Low, keduanya diperbaiki (penjaga tanda tangan
Data Lama fail-closed untuk ID tidak baku; nama lawan surat di PDF dibatasi). Catatan terbuka: peran "Sendiri" bisa
menghapus dokumen pada suratnya yang sudah ditandatangani (tercatat di Riwayat).
`bun audit`: 1 critical + 3 high pada `better-auth` 1.6.x (advisory yang sudah ada, bukan dari perubahan ini) — belum ditangani.
