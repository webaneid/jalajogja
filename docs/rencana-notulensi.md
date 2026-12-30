# Rencana Notulensi (Minutes of Meeting)

Status 2026-12-31: **tahap diskusi. Belum ada rancangan yang disetujui, belum ada kode.**

## 1. Fakta dari pedoman PP IKPM (sudah dicek)
- Rapat **tidak** dikelompokkan per Program Pokok Renstra. Kegiatan masuk BAB III (wajib Program Pokok); rapat masuk BAB IV
  "Pelaksanaan Rapat dan Musyawarah".
- Kolom: Nomor, Jenis Pertemuan, Tanggal Agenda, Peserta, Hasil/Keputusan.
- Jenis: Rapat Kerja, Rapat Pengurus, Pertemuan Anggota, Pertemuan Lainnya.
- Lampiran pendukung (boleh disertakan): **"Notula rapat kerja dan rapat pengurus"**.
- ART Pasal 20: Rapat Kerja tiap tahun (evaluasi tahun berjalan + rencana tahun berikutnya).
- Program I mencakup "pertemuan dan konsolidasi internal pengurus", jadi pertemuan bersifat kegiatan boleh dicatat di Program I.

## 2. Yang sudah ada di aplikasi
- Rapat = `activities.kind = "rapat"` (`apps/web/lib/activities.ts`, `components/reports/activity-form.tsx`): jenis, agenda,
  tanggal, tempat, peserta, jumlah, hasil/keputusan, cerita, foto, tautan. Tampil di tabel BAB IV.
- Form rapat punya "Program Pokok (opsional)" yang tidak dipakai di PDF. Usul: hapus. **Belum disetujui user.**
- Program Kerja punya catatan evaluasi bertanggal rapat (`work_program_evaluations`) — pertimbangkan hubungannya.

## 3. Pertanyaan yang menunggu jawaban user
1. Siapa yang mencatat, dan kapan (saat rapat atau dirapikan sesudahnya)?
2. Isi notula: agenda, daftar hadir, pembahasan, keputusan, tugas (penanggung jawab + tenggat)?
3. Keluaran: PDF, tanda tangan pimpinan rapat + notulis, bagikan lewat WhatsApp?
