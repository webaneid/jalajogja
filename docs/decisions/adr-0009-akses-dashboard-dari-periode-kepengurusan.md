# ADR-0009: Akses Dashboard Ditentukan Penugasan di Periode Kepengurusan

**Status:** Accepted
**Tanggal:** 2026-12-29

## Context
Akses dashboard sekarang = baris `users` per tenant, berlaku selamanya sampai dihapus manual. Masa jabatan di
`officers` tidak berakibat apa pun. User menetapkan: masa aktif melekat di kepengurusan, bukan diatur per orang.

## Decision
- Akses dan **peran** melekat pada penugasan orang di satu periode kepengurusan.
- Akses dihitung saat tiap permintaan dari periode Aktif; akun dan data tidak dihapus.
- Owner dikecualikan.

## Alternatif yang Dipertimbangkan
- Tanggal akhir per akun — ditolak: harus diisi satu per satu.
- Cron yang menghapus baris `users` saat periode habis — ditolak: tidak seketika, riwayat peran hilang,
  perpanjangan harus mengundang ulang.

## Konsekuensi
- Orang yang sama boleh berperan berbeda antar periode; riwayatnya tersimpan.
- Semua tempat yang membaca `users` untuk memutuskan akses harus lewat satu fungsi.
- Pengguna dashboard yang tidak tercatat di periode aktif akan kehilangan akses: penegakan harus diaktifkan
  sadar, dengan daftar terdampak ditampilkan lebih dulu.
