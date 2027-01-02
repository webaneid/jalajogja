# Dokumen dari IKPM Pusat ke tenant

Status: dikerjakan 2027-01-02. Pengembangan modul Dokumen — tanpa tabel, menu, atau migration baru.

- **Kategori** (hanya di Pusat) boleh punya tujuan bawaan: semua tenant / tenant tertentu
  (`settings` general `document_targets`). Dokumen di kategori itu tujuannya sudah terisi.
- **Kirim** di halaman dokumen Pusat: owner, ketua, sekretaris + izin Edit Dokumen. Tidak otomatis saat disimpan.
  Centang **Hanya untuk internal** = tenant tidak bisa memublikasikan.
- Tiap tenant menerima **salinan** di kategori "Dari IKPM Pusat", sifat **internal**; tenant bebas mengubah ke publik
  kecuali dikunci. Penanda di `documents.structured_data.fromPusat` (hanya ditulis server).
- Kirim lagi: yang belum punya dikirimi; versi baru ditambahkan sebagai versi baru (publik/internal pilihan tenant
  tetap); kunci yang baru dicentang memaksa internal.
- Pemberitahuan di lonceng dashboard. Hapus di Pusat tidak menghapus salinan tenant.
