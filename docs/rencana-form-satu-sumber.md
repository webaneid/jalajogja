# Form data anggota: satu sumber untuk `/akun` dan admin (2026-12-26)

Permintaan user: aturan, sumber, dan isi form admin **sama persis** dengan `/akun`. Bedanya hanya admin yang mengisi.

## Cara
Admin memakai **komponen `/akun` yang sama** dengan prop `admin` (pola `ProfesionalClient`). Bukan menyalin aturan.
Acuan selalu versi `/akun`. Form salinan di `components/members/wizard/` dihapus setelah tidak dipakai.

| Bagian | Komponen bersama | Status |
|---|---|---|
| Profesional | `profesional-client.tsx` | sudah |
| Usaha | `usaha-client.tsx` | selesai |
| Pesantren | `pesantren-client.tsx` | selesai |
| Identitas, Kontak & Alamat, Pendidikan | dipecah dari `akun/lengkapi/page.tsx` | tahap 3 |

Pemuat data juga satu: fungsi di `lib/member-data/` dipakai route `GET /api/akun/*` dan halaman admin.

## Yang tetap khusus admin (bukan perbedaan aturan)
- Status keanggotaan dan Tanggal Bergabung (data milik tenant, anggota tidak boleh mengubah).
- Izin `anggota` + keanggotaan tenant diperiksa di server; kunci edit dipegang halaman Edit.
- Persetujuan anggota untuk data sensitif (ADR-0007) dan tanda "tampil publik" tetap diputuskan server.
- Unggah gambar memakai pustaka media tenant (admin tidak boleh masuk pustaka pribadi anggota).

## Konsekuensi (disetujui user)
Data lama/impor yang belum lengkap tidak bisa disimpan admin sebelum isian wajib diisi.

## Tidak dikerjakan
Skema DB, aturan baru yang tidak ada di `/akun`, form di luar data anggota.

## Uji
Type-check, build, skrip regresi untuk action admin (tenant lain dan tanpa izin ditolak), security review, lalu browser.
