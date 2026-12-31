# Tabel Seragam di Dashboard

Permintaan user 2027-01-01: semua daftar modul berbentuk sama seperti Surat Keluar/Post, dan responsif di HP.

## Keputusan user
- HP: tiap baris menjadi kartu.
- Cakupan: semua halaman daftar modul. Tabel di dalam halaman detail (rincian tagihan, laporan keuangan) menyusul.

## Cara
- `components/ui/responsive-table.tsx` (`ResponsiveTable`): satu-satunya tabel daftar. Gaya Surat Keluar; tabel mulai `lg`,
  di bawahnya kartu. Tanpa hook, bisa dipakai komponen server maupun client. Baris tidak bisa diklik; judul adalah tautan.
- `components/dashboard/list-page.tsx` (`ListPage`): bungkus halaman daftar (judul, keterangan, tombol).
- Logika halaman (query, izin, filter, aksi) tidak diubah.

## Tahapan (commit per tahap)
1. Komponen + Pengumuman, Notulensi, Laporan Tahunan, Program Kerja, Surat, Website, Dokumen.
2. Toko, Donasi, Event.
3. Keuangan.
4. Anggota, Akun, Pengurus, Ringkasan Tenant.

## Status (2027-01-01): SELESAI, commit lokal
Tahap 1–4 selesai. Tambahan di luar daftar tahap: Sinergi, Program Sinergi, Staf, Divisi, sejarah pengurus, Pengguna dan
Role (Pengaturan), kategori Dokumen/Donasi/Event/Toko, Mitra, Produsen. Judul halaman disamakan (`text-2xl font-bold`).
Menu samping Pengurus, Surat, Keuangan, dan Dokumen kini pindah ke atas di HP (sebelumnya menjepit isi).
Perbaikan ikutan: input edit kategori dokumen kehilangan fokus tiap ketikan (komponen didefinisikan di dalam komponen).

Tidak diubah: tabel di halaman detail, pohon Akun Keuangan, grid Media, kartu alamat Asal Kirim, dashboard ringkasan.

Uji: `type-check` + `build`; dicek di browser (lebar dan 380px) pada sebagian halaman — halaman yang datanya kosong atau
tidak bisa diakses akun uji (Produsen, Pencairan) belum dilihat. UI saja: tanpa perubahan query, izin, atau aksi.
