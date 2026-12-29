# ADR-0012: Cabut akses dashboard tanpa menghapus baris pengguna

Status: Accepted (2026-12-29)

## Konteks
`tenant.users` dirujuk sebagai pembuat/penyetuju oleh surat, transaksi, anggaran, pencairan, post, dan lainnya.
Menghapus barisnya gagal (FK tanpa aksi) atau mengosongkan nama pembuat (FK SET NULL). Permintaan user: yang dicabut
hanya aksesnya, semua hasil pekerjaan tetap tercatat.

## Keputusan
Cabut akses = `role = 'nonaktif'`, `custom_role_id = NULL`. Baris tidak dihapus. Semua pemeriksaan akses dan daftar
pengguna memperlakukan `nonaktif` sebagai bukan pengguna. Memberi akses lagi menghidupkan baris yang sama.

## Konsekuensi
Query baru ke `users` yang berarti "punya akses" wajib mengecualikan `nonaktif` (`lib/tenant-user.ts`).
