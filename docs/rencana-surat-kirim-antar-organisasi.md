# Surat: unggah, kirim antar-organisasi, terima, bagikan

Status: dikerjakan 2027-01-02. Pengembangan modul Surat yang ada — tanpa tabel, menu, atau migration baru.

## 1. Unggah surat jadi
Jalur "Catat Surat Keluar Lama" menjadi **Unggah Surat Keluar** (PDF/JPG/PNG, tanpa nomor otomatis, PDF, TTD),
dan hasilnya bisa dikirim. Surat yang diketik di aplikasi bisa dikirim setelah PDF-nya dibuat.

## 2. Kirim
Di halaman detail surat keluar (izin Edit surat): pilih satu atau beberapa organisasi aktif, termasuk IKPM Pusat.
Di tiap penerima dibuat satu **surat masuk** berisi salinan berkas (bucket privat penerima) — salinan beku,
perubahan di pengirim tidak mengubahnya.

Penanda (hanya ditulis server, memakai kolom lama `inter_tenant_to` / `inter_tenant_status`):

| Baris | `inter_tenant_to` | `inter_tenant_status` |
|---|---|---|
| Surat masuk di penerima | `dari:{slug}:{idSurat}` | `pending` → `delivered` |
| Surat keluar di pengirim | `ke:{slug},{slug}` | `pending` → `delivered` (semua menerima) |

Penerima harus punya pengguna dashboard aktif. Organisasi yang sudah pernah dikirimi tidak dikirimi lagi,
kecuali salinannya sudah dihapus penerima.

### 2.1 Organisasi di kolom "Kepada" (2027-01-02)
Kolom Kepada/Pengirim menampilkan kelompok **Organisasi di Jalakarta** (di atas Kontak Surat dan Anggota), jadi tidak
perlu membuat kontak. IKPM Pusat juga ditemukan dengan kata "PP IKPM". Bila Kepada sama dengan nama organisasi, ia
sudah terpilih di panel Kirim. Mengirim tetap langkah tersendiri. Yang tersimpan hanya nama (tanpa kolom baru).

## 3. Pemberitahuan dan Terima
- Dashboard → "Perlu Tindakan": jumlah surat masuk menunggu diterima.
- Lonceng dashboard (yang dipakai Pengumuman): satu baris per surat menunggu, hanya bagi yang boleh melihat semua surat.
- Tombol **Terima** (izin Edit surat): tanggal diterima + nomor agenda terisi, status "Diterima".
  Pengirim melihat "Diterima oleh …" per organisasi; bila semua sudah, status suratnya "Diterima".

## 4. Delegasi dan bagikan
- Delegasi / pemberitahuan ke anggota: fitur **Disposisi** yang sudah ada (muncul setelah diterima).
- **Bagikan**: satu tautan baca `/{slug}/surat/{token}` untuk surat masuk yang sudah diterima.
  Siapa pun pemegang tautan bisa membaca (tanpa login, tanpa verifikasi HP) — permintaan user.
  Pembatas: berlaku 30 hari, bisa dicabut, halaman tidak diindeks. Disimpan di `merge_fields.share`
  (kunci ini dibuang dari kiriman klien).

## Belum
Notifikasi WA/email ke pengurus penerima. Balasan surat.
