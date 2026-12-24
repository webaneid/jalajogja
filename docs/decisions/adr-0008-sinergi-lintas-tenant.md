# ADR-0008 — Halaman Sinergi anggota menjangkau seluruh anggota IKPM

Status: Accepted (2026-12-24)

## Konteks
Direktori publik dikunci per tenant. Sinergi antar angkatan/kabupaten/provinsi tidak mungkin dalam batas itu.

## Keputusan
Halaman sinergi (tahap 2) menjangkau seluruh anggota lintas tenant, HANYA untuk anggota yang login.
Kontak tampil sesuai flag publik pemiliknya; alamat maksimal sampai kecamatan. Direktori publik tetap per tenant.

## Alternatif ditolak
- Tetap per tenant: tujuan sinergi tidak tercapai.
- Terbuka tanpa login: data anggota lintas tenant bisa dipanen.

## Konsekuensi
Query sinergi tidak JOIN `tenant_memberships` satu tenant — pengecualian ini hanya untuk modul sinergi.
