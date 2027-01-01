# Rencana: Lonceng di dashboard pengurus

Status: **rencana** (2027-01-02), belum ada kode. Menunggu keputusan user (§ 6).

## 1. Masalah
Modul Pengumuman (`rencana-pengumuman.md`) hanya untuk pengunjung dan anggota tenant. Pengurus di dashboard tidak
menerima kabar apa pun: dari platform, dari IKPM Pusat, atau saat ada kiriman antar-organisasi.

## 2. Bentuk
Satu lonceng di bagian atas dashboard (angka belum dibaca), daftar singkat, dan halaman "Notifikasi".
Dua macam isi, satu tempat:

| Macam | Dibuat oleh | Contoh |
|---|---|---|
| Pengumuman | manusia | platform → semua organisasi; Pusat → semua / per jenis / pilihan |
| Kejadian | sistem | "Forbis mengirim Laporan Tahunan 2026" → pengurus Pusat |

Modul Pengumuman yang ada **tidak diubah** (sasarannya lain).

## 3. Data (schema public, bukan per tenant)
- `notices`: pengirim (platform | tenant), sasaran (semua | jenis organisasi | daftar organisasi), judul, isi teks,
  tautan dalam dashboard, modul (untuk izin), penting, berlaku sampai, dibuat.
- `notice_reads`: notice + akun.

Satu pengumuman ke semua organisasi = satu baris. Tenant baru tidak butuh langkah tambahan.

## 4. Siapa
- Penerima: pengguna dashboard organisasi sasaran. Kejadian bermodul hanya untuk yang punya akses modul itu.
- Kirim: admin platform (`/platform`), dan owner/ketua/sekretaris IKPM Pusat.
- Daftar organisasi penerima disaring di server dari sesi; isi berupa teks biasa; tautan hanya alamat dalam aplikasi.

## 5. Tahapan
1. Tabel, lonceng, halaman Notifikasi, kirim dari platform.
2. Kirim dari IKPM Pusat.
3. Kejadian otomatis: Laporan Tahunan terkirim (pertama). Surat antar-organisasi menyusul bila fiturnya sudah ada.

## 6. Keputusan user
1. Penerima hanya pengurus di dashboard (usul), atau anggota juga?
2. Cukup lonceng (usul), atau pengumuman penting juga dikirim lewat email/WhatsApp?
3. Pengurus organisasi boleh membalas? (usul: tidak, satu arah)
