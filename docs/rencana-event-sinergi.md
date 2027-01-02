# Event: kabar ke organisasi lain + masuk Laporan Tahunan

Status: dikerjakan 2027-01-02. Pengembangan modul Event — tanpa tabel, menu, atau migration baru.
Kartu **Sinergi & Laporan** di formulir Event (tidak tampil di halaman publik), tersimpan bersama event.

## 1. Kabarkan ke organisasi lain
- Pilihan: semua organisasi, atau beberapa (IKPM Pusat di urutan pertama). Bawaan: tidak ada.
- Yang boleh: owner, ketua, sekretaris (sama dengan kiriman Pusat), dan punya izin Edit event.
- Disimpan sebagai pengumuman di tenant IKPM Pusat: `source = org-event:{sasaran}`, `source_id = {tenantId}:{eventId}`.
  Satu event satu kabar. Tidak pernah urgent, tidak tampil di website, hilang dari lonceng setelah event lewat.
- Hanya tampil bila event **Published**/Completed; draft atau batal = disimpan pilihannya, tidak terlihat.
- Penerima: lonceng dashboard → halaman baca berisi waktu, tempat, tombol **Buka halaman event**,
  **Bagikan ke WhatsApp**, **Salin tautan**.

## 2. Masuk Laporan Tahunan (cabang dan forum)
- Yang boleh: izin Edit event **dan** Edit Laporan Tahunan.
- Dicentang → satu baris `activities` (kegiatan) dengan `detail.eventId`.

| Isian laporan | Sumber |
|---|---|
| Program Pokok | dipilih di kartu |
| Nama, tanggal, tempat | event (mengikuti setiap event disimpan) |
| Sasaran/peserta | isian sendiri; kosong = "Target {kapasitas} peserta" |
| Capaian yang diharapkan | isian di kartu (`detail.expected`) |
| Jumlah peserta | dihitung dari pendaftar hadir (bila belum ada check-in: terkonfirmasi), bisa diisi manual |
| Capaian, cerita, foto | diisi pengurus di Laporan setelah acara |

- PDF: bila Capaian masih kosong, tercetak "Target: …" — harapan tidak ditulis sebagai capaian.
- Event draft/batal tidak ikut di PDF.
- Centang dilepas / event dihapus: baris dihapus bila belum ada capaian, cerita, atau foto; bila sudah ada,
  dibiarkan dan dikelola di Laporan.
- Kegiatan yang sudah dilaporkan lewat Program Kerja jangan dicentang lagi (terhitung dua kali).

## Belum
Menautkan event ke butir Program Kerja divisi. Notifikasi WA/email.
