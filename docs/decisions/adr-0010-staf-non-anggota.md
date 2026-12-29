# ADR-0010: Staf non-anggota boleh punya akses dashboard lewat periode kepengurusan

Status: Accepted (2026-12-29, diminta user: "office boy bisa masuk di kepengurusan, bisa dipecat/diganti kapanpun").
Mengubah aturan lama "pengurus wajib anggota IKPM" **hanya untuk staf**.

## Keputusan
- **Pengurus** tetap wajib anggota. **Staf** (bukan anggota) dicatat terpisah di `officer_staff`, menempel ke periode.
- Staf tidak masuk susunan pengurus, tidak bisa menandatangani surat, tidak menjadi target PJ.
- Akun staf: baris `users` dengan `member_id` kosong.
- Undangan dikirim **hanya lewat email platform** (bukan SMTP tenant) ke **email staf**; tautannya tidak pernah ditampilkan ke admin (admin tidak bisa membuat akun
  atas nama email orang lain). Email yang sudah punya akun wajib login dengan akun itu.
- Yang mengelola: owner, ketua, sekretaris. Menonaktifkan staf langsung mencabut aksesnya —
  dihitung dari baris staf tiap permintaan (`lib/dashboard-access.server.ts`), bukan dengan menghapus akun.

## Alasan
Memaksa staf menjadi "anggota" akan mencemari data alumni. Tabel terpisah membuat semua pembaca data pengurus
(surat, susunan, laporan) tidak perlu berubah.

## Konsekuensi
Tanpa SMTP platform undangan staf tidak bisa dikirim. Kode yang menganggap pengguna dashboard selalu anggota harus
menerima `member_id` kosong.
