# Rencana Notulensi (Minutes of Meeting)

Status 2026-12-31: **rancangan § 5 disetujui. Tahap 1–4 selesai kode (+ sambungan Laporan Tahunan); belum push/deploy.**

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

## 3. Keputusan user (2026-12-31)
- Sederhana dan mudah dipakai.
- Peserta hadir dipilih dari anggota, seperti pemilih anggota yang sudah ada.
- Yang mencatat: siapa pun yang login dan diberi akses (bisa lewat role kustom). Pasti punya akses: owner, ketua,
  sekretaris, bendahara.
- Isi wajib: agenda, daftar hadir, pembahasan, keputusan; tugas + penanggung jawab boleh.
- Pratinjau seperti editor surat. Hasil PDF; font, kop, dan footer ikut pengaturan surat.
- Tanda tangan memakai mesin TTD surat: pimpinan rapat (ketua atau yang memimpin) dan notulis.
- Hasil harus lebih baik dari dua contoh (notulen Setda Malang, notulensi PMI Pali).

Catatan teknis: `letter_signatures` mewajibkan `officer_id`, jadi notulis staf (bukan pengurus) belum bisa TTD
lewat mesin itu tanpa penyesuaian.

## 4. Keputusan tambahan (2026-12-31)
- Semua digital; peserta tidak diketik lepas.
- Notulensi otomatis menjadi data rapat Laporan Tahunan.
- Pimpinan rapat pasti pengurus; bila yang memimpin bukan pengurus, penanda tangannya dipilih dari pengurus.
- WhatsApp: cukup salin tautan; penerima membuka halaman atau mengunduh PDF.

## 5. Rancangan (usul, belum disetujui)
### 5.1 Menu dan akses
- Menu sendiri **Notulensi**, modul izin baru `notulensi`.
- Owner, ketua, sekretaris, bendahara: penuh. Lainnya diatur lewat role kustom / akses divisi (ADR-0011).

### 5.2 Isi
- Kepala: judul, jenis pertemuan (`MEETING_TYPES`), tanggal, jam mulai-selesai, tempat, pimpinan rapat
  (pengurus), notulis (bawaan: akun yang mencatat).
- Daftar hadir: pengurus dan anggota dari pencarian. Tamu luar dari **Kontak Surat** (ditambah sekali, tersimpan).
  Status hadir / izin / tidak hadir.
- Per agenda: pembahasan, keputusan, tugas (uraian, penanggung jawab dari daftar hadir/pengurus, tenggat).
- Penutup: rapat berikutnya (opsional).

### 5.3 Pratinjau dan PDF
- Pratinjau berhalaman seperti editor surat; kertas, font, kop, footer dari pengaturan surat.
- Pakai ulang perakit HTML dan `renderLetterPdf`.

### 5.4 Tanda tangan
- Dua slot: pimpinan rapat dan notulis. TTD lewat tautan + login, QR verifikasi, seperti surat.
- Perlu tabel TTD sendiri: `letter_signatures` terikat ke surat dan `officer_id`, sedangkan notulis bisa bukan pengurus.
- Setelah ada TTD, isi terkunci; mengubah berarti membatalkan TTD.

### 5.5 Tautan bagikan
- Tombol "Salin Tautan": halaman baca + unduh PDF, tanpa login, alamat berisi kode acak.
- Aktif setelah kedua TTD lengkap. Siapa pun yang memegang tautan bisa membaca.

### 5.6 Laporan Tahunan
- Tiap notulensi membuat/memperbarui satu baris `activities` (`kind="rapat"`): jenis, agenda, tanggal, tempat,
  jumlah hadir, keputusan. Diubah hanya lewat Notulensi. Hanya tenant cabang/forum (`hasReportModule`).
- Rapat yang sudah dicatat sebelumnya dibiarkan.

### 5.7 Tahapan
1. Tabel (migration baru), izin, daftar + form.
2. Pratinjau dan PDF.
3. Tanda tangan dan verifikasi.
4. Tautan bagikan dan sambungan ke Laporan Tahunan.

### 5.8 Tahap 1 (2027-01-01)
- Migration `0133_meeting_minutes.sql` WAJIB sebelum kode (Laporan Tahunan membaca kolom `activities.minutes_id`).
- Sambungan Laporan Tahunan (§ 5.6) dikerjakan lebih awal, bersama tahap 1.
- Uji: `apps/web/scripts/smoke-minutes.ts` (DB lokal).
- Permintaan user: pembahasan, keputusan, cerita memakai editor (`RichField`, sama dengan Laporan Tahunan), bukan textarea.
  Keputusan masuk kolom "Hasil Rapat" persis seperti diketik (penomoran mengikuti editor).

### 5.9 Tahap 2 (2027-01-01)
- Satu penyusun isi (`lib/minutes-doc.ts`) untuk pratinjau (`/notulensi/{id}/pratinjau`, editor Surat mode baca) dan PDF
  (`/api/minutes/{id}/pdf`). Kertas, huruf, margin, kop, footer dari pengaturan Surat; tabel bergaya Laporan Tahunan.
- Lebar kolom = atribut tabel `columnSize` (editor) dan `colgroup` (PDF).
- Dua kotak tanda tangan masih kosong sampai tahap 3. Pratinjau menampilkan isi yang sudah disimpan.

### 5.10 Tahap 3 (2027-01-01)
- Tabel `minutes_signatures` (ditambahkan ke migration 0133 yang belum pernah di-deploy; di lokal jalankan ulang).
- Dua peran: `leader` (pengurus periode berjalan, tidak wajib `can_sign`) dan `notulis` (akun pencatat yang aksesnya masih berlaku).
- Tautan `/{slug}/ttd-notulen/{token}` (30 hari), wajib masuk. QR membuka `/{slug}/verify/{hash}`.
- Satu tanda tangan saja sudah mengunci isi. Pemegang hak tulis bisa membatalkan semua tanda tangan.

### 5.11 Tahap 4 (2027-01-01)
- Kolom `meeting_minutes.share_token` (di migration 0133; di lokal jalankan ulang).
- "Salin tautan bagikan" muncul setelah dua tanda tangan. Halaman `/{slug}/notulen/{token}` + `/api/minutes/share/{token}/pdf`,
  tanpa masuk, di luar layout publik (tanpa pelacak). Membatalkan tanda tangan mematikan tautan.
- Semua kode QR (surat, notulen, verifikasi, tiket, QRIS dinamis) berwarna primer tenant; warna muda otomatis digelapkan
  (`scannable()` di `lib/qr-code.ts`). QRIS statis berupa gambar unggahan, tidak diubah.

## Audit Keamanan
2027-01-01, tahap 1: 0 Critical/High, 1 Medium, 3 Low.
- Diperbaiki: pimpinan rapat hanya pengurus periode berjalan; cerita kini memang isian editor dan dibersihkan `cleanRich`, sama seperti Laporan Tahunan; log hanya kode galat.
- Diterima (sesuai rancangan): pemegang akses tulis notulensi bisa mencari nama anggota dan Kontak Surat serta menambah tamu,
  walau tanpa izin Anggota/Surat. Belum ada pembatas laju.
- Tahap 2: 0 Critical/High/Medium, 1 Low (gambar luar lewat isian) — diperbaiki, node gambar/sematan dibuang saat simpan.
- Tahap 3: 0 Critical/High/Medium, 1 Low (notulis yang aksesnya dicabut masih bisa tanda tangan) — diperbaiki. Belum ada jejak siapa yang membatalkan tanda tangan (keputusan user).
- Tahap 4: 0 Critical/High/Medium, 2 Low (balapan bagikan vs batal; antrean render) — keduanya diperbaiki. Token ada di path URL, jadi tercatat di log akses server; tautan tidak kedaluwarsa.
