# ADR-0015 — Status periode kepengurusan dihitung dari tanggal

Status: Accepted (2026-12-30, permintaan user). Supersedes bagian "diaktifkan/ditutup dengan tombol" di ADR-0009.

## Keputusan
- Tanggal adalah satu-satunya penentu. Hari ini di dalam rentang = **Aktif**; sudah lewat = **Arsip**; belum mulai =
  **Akan Datang**. Tombol Aktifkan dan Tutup dihapus. Nilai di database tetap `active | closed | draft`.
- Rentang dua periode tidak boleh bertumpuk dan tanggal selesai wajib diisi. Data lama yang bertumpuk: yang mulainya
  paling akhir yang berlaku. Periode lama karena itu tidak mungkin menimpa periode berjalan.
- Tanpa periode yang memuat hari ini = tidak ada periode aktif (Owner tidak pernah terdampak).
- Penyelarasan dijalankan saat diakses (tanpa cron). Saat sebuah periode menjadi Aktif, peran penugasan diterapkan
  dan undangan dikirim, sekali saja.
- Masa jabatan pengurus (dari–sampai) ikut menentukan: di luar rentang = tidak berlaku.
- Arsip tetap bisa dilengkapi (divisi, pengurus) oleh Owner/Ketua/Sekretaris; tidak pernah memberi akses.
