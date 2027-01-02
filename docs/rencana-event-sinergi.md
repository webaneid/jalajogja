# Event: kabar ke organisasi lain + masuk Laporan Tahunan

Status: dikerjakan 2027-01-02. Pengembangan modul Event — tanpa tabel atau menu baru; satu kolom (migration 0143).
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
| Capaian | diketik manual, di kartu Event atau di Laporan (satu isian yang sama) |
| Jumlah peserta | dihitung dari pendaftar hadir (bila belum ada check-in: terkonfirmasi), bisa diisi manual |
| Cerita, foto | diisi di Laporan setelah acara |

- Tidak ada teks capaian otomatis.
- Event draft/batal tidak ikut di PDF.
- Centang dilepas / event dihapus: baris dihapus bila belum ada cerita, foto, atau capaian berformat dari Laporan; bila sudah ada,
  dibiarkan dan dikelola di Laporan.

## 3. Program Kerja adalah sumbernya
Program Kerja → **Buat Event** (atau pilih program di kartu Event). Tertaut (`events.work_program_id`):
- Opsi "Masukkan ke Laporan Tahunan" **tidak ada**; masuk Laporan lewat pelaksanaan program.
- Halaman program menampilkan event tertaut dengan tombol **Laporkan dari event ini**: nama, tanggal, tempat, dan
  jumlah peserta sudah terisi; capaian dan kesesuaian target diisi manual.
- Daftar program mengikuti hak Program Kerja (divisi sendiri / pimpinan). Yang tidak berhak tidak bisa mengganti tautan.
- Baris laporan otomatis yang masih kosong dihapus saat event ditautkan; bila sudah berisi capaian, jumlah, cerita,
  atau foto, dibiarkan dengan peringatan.

Migration **0143 wajib sebelum kode** (halaman event membaca kolom ini).

## Belum
Notifikasi WA/email.
