# ADR-0011 — Hak akses pengurus mengikuti divisi per periode

Status: Accepted (2026-12-29)

## Konteks
Role kustom berlaku lintas periode: diubah/dihapus untuk periode baru ikut mengenai periode lama.

## Keputusan
Hak akses pengurus selain peran bawaan disimpan di divisi (yang sudah milik satu periode). Akun memakai peran
`divisi`; hak akses dihitung tiap permintaan dari periode aktif. Role kustom dipertahankan untuk staf.

## Akibat
Ganti periode otomatis mengganti hak akses tanpa memindah data. Mengubah divisi seseorang = mengubah haknya,
sehingga perpindahan divisi ikut dijaga. Detail: `docs/rencana-pengurus-periode.md` § 9.
