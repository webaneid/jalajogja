# Rencana — Dokumentasi Surat Masuk & Keluar

> Status 2026-12-29: tahap 1 selesai (lokal, belum commit). Tahap 2–3 belum.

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
