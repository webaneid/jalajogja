# Temuan saat menyusun dokumentasi

Dicatat sambil mencoba alur di lokal. Belum diperbaiki, menunggu keputusan user.

## Cara menambah anggota (2027-01-01, organisasi contoh jenis forum)

| # | Temuan | Dampak |
|---|---|---|
| 1 | Pengurus bisa menyimpan nomor HP yang sudah dipakai anggota lain, tanpa peringatan. `upsertMemberContactAction` tidak memanggil `phoneTaken()`, padahal aturannya wajib (`docs/audit-akun-2026-12.md`) | Dua anggota satu nomor; nomor dipakai untuk login dan OTP |
| 2 | Kolom **Email** dan **Status Domisili** wajib, tetapi tidak bertanda bintang merah. Di `/akun/lengkapi` formulirnya sama | Pengguna baru tahu setelah muncul pesan galat |
| 3 | Di halaman Edit Anggota, tulisan **Provinsi:** di bawah Tempat Lahir kosong (saat menambah terisi "Jawa Timur") | Tampilan saja |
| 4 | Anggota sudah tersimpan sejak bagian pertama. Bila ditinggalkan lalu diulang dari awal, datanya ganda tanpa peringatan (kecuali NIK diisi) | Data ganda. Sudah ditulis di panduan |
| 5 | Pertanyaan "Apakah **Anda** Wali Santri?" dan "tempat **Anda** berdomisili" muncul juga saat pengurus mengisi data orang lain | Membingungkan |

## Pertanyaan
- Kolom **No. ID Forum** kosong untuk anggota yang baru ditambah bila format nomor belum diatur. Panduannya akan ditulis
  bersama Pengaturan Anggota.
- Status setelah menambah anggota di organisasi jenis **cabang** belum dicoba, jadi belum ditulis di panduan.
