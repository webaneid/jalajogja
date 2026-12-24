# ADR-0007 — Perubahan data sensitif anggota oleh admin wajib disetujui anggota

Status: Accepted (2026-12-24)

## Konteks
Data anggota bersifat global lintas tenant; admin tenant tempat ia terdaftar bisa mengubahnya.

## Keputusan
Data identitas & kontak utama milik anggota yang sudah punya akun hanya berubah setelah anggota menyetujui,
dalam keadaan login. Data lain langsung berlaku dengan pemberitahuan. Rincian: `docs/arsitektur-anggota-upgrade.md` § 12.

## Alternatif ditolak
- Semua perubahan butuh persetujuan: kerja sekretaris macet bila anggota tidak merespons.
- Langsung berlaku + bisa dibatalkan: nomor HP/email sempat berubah (identitas login).
- Tautan bertoken tanpa login: siapa pun pemegang tautan bisa menyetujui, termasuk admin pengaju.

## Konsekuensi
Editan admin pada data sensitif tidak langsung tampil; butuh tabel permintaan (migration 0100).
