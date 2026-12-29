# ADR-0013: Akses Program Kerja ditentukan oleh jabatan di divisi, bukan matriks modul

Status: Accepted (2026-12-29)

## Konteks
Program kerja tiap divisi hanya boleh dilihat divisi itu sendiri. Matriks izin (owner, ketua, sekretaris, bendahara,
peran kustom, "Ikut Divisi" ADR-0011) bekerja per modul, tidak per divisi: izin modul akan membuka semua divisi.

## Keputusan
- Owner, Ketua, Sekretaris, Bendahara: melihat semua program.
- Selain itu akses berasal dari `officers` aktif di periode berstatus aktif milik anggota yang login: `division_id`
  menentukan divisi yang boleh dilihat dan diisi; `division_id` kosong = Pengurus Harian.
- Tidak ada modul "program kerja" di matriks izin. Satu penjaga server: `lib/work-program-access.server.ts`.

## Akibat
- Peran kustom dan staf tidak bisa diberi akses program kerja tanpa jabatan pengurus.
- Jabatan dicabut atau periode selesai: akses hilang tanpa pekerjaan tambahan.
