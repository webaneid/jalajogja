# Panduan Pendaftaran Bertahap (anggota tenant)

Tanggal: 2026-12-26. Status: dikerjakan.

## Keadaan sebelumnya
Belum ada alur bertahap. Yang ada: lapisan di kartu `/akun` (satu tombol), popup kecil pilihan
Usaha/Pesantren/Profesional, daftar kekurangan di `/gabung`, wizard data diri 3 langkah. Habis login tidak ada
yang mengarahkan, dan wizard selesai tanpa menyebut langkah berikutnya.

## Aturan (keputusan user)
| | Cabang / Angkatan / Pusat | Forum |
|---|---|---|
| Data diri | wajib | wajib |
| Salah satu Usaha/Pesantren/Profesional (modul aktif di `/ekosistem/pengaturan`; bila hanya 1 aktif, itu yang diisi) | **disarankan, boleh dilewati** (perubahan: dulu wajib) | wajib |
| Gabung / iuran / persetujuan | — | sesuai pengaturan forum |
| Popup | bisa dilewati per sesi per langkah | tidak bisa dilewati (ada tombol Keluar) |

## Siapa yang dapat popup
- Cabang/Angkatan/Pusat: anggota yang punya baris keanggotaan di tenant itu. Yang mampir tidak diganggu.
- Forum wajib: (1) daftar lewat `/register` forum itu, atau (2) membuka `/gabung` (klik Gabung), atau baris
  `forum_status='pending'`. Yang mampir tidak diganggu.
- Tanda (1) dan (2): `tenant_{slug}.settings`, group `forum`, key `forum_intent:{memberId}` (grup baru butuh migration karena ada CHECK constraint). **Bukan** baris
  `tenant_memberships`, supaya calon tidak muncul di direktori publik atau hitungan anggota. Tanpa migration.
- Pendaftar forum lama (sebelum fitur ini) tertandai saat mereka klik Gabung.

## Bagian teknis
- `requiredDirectoryModules(tenantType, modules)`: forum → modul aktif; selain forum → kosong. Dipakai
  `/akun`, label kartu, pesan selesai, kartu grup WA, daftar "Anggota Pending".
- `lib/onboarding.server.ts`: satu sumber langkah, dipakai kartu `/akun` dan popup.
- `GET /api/akun/onboarding?slug=`: hanya data milik sesi yang login.
- Popup dipasang di layout publik; tidak muncul di halaman langkah itu sendiri, login/daftar, keranjang,
  checkout, invoice, transaksi.
- Form Usaha/Pesantren/Profesional memicu pengecekan ulang setelah simpan.
- Banner kuning lama (pengecekan longgar) diganti kartu "Langkah Pendaftaran".

## Akibat yang perlu diketahui
- Anggota cabang yang data dirinya sudah lengkap tapi belum mengisi direktori: kartu langsung terverifikasi,
  keluar dari "Anggota Pending", dan menerima pesan "Keanggotaan Aktif" sekali saat membuka `/akun`.

## Ditunda
- Definisi "Profesional" (dosen, guru, pegawai tidak merasa profesional) — dibahas setelah alur ini.
- Daftar calon forum di dashboard pengurus.

## Hasil uji layar HP + simpan form asli (2026-12-26, localhost, lebar 375px)

Diperbaiki:
- Tombol popup berlabel panjang tidak turun baris sehingga popup melebar dari layar.
- Popup (wajib di forum) menutupi form data diri. Sekarang popup tidak muncul di halaman isian data
  (`/akun/lengkapi`, `/akun/data`, `/akun/usaha`, `/akun/pesantren`, `/akun/profesional`), kecuali setelah form itu menyimpan.

Lolos: simpan data diri 3 langkah, simpan data profesional lalu popup "Gabung" muncul sendiri, `/gabung` tidak disela,
popup cabang bisa dilewati. Belum diuji: bayar iuran, persetujuan, daftar lewat Google, custom domain, HP sungguhan.

## Istilah mengikuti pengaturan tenant (2026-12-26)

- Nama data direktori: hanya modul yang aktif di `/ekosistem/pengaturan` (label khusus ikut dipakai).
- Langkah gabung mengikuti syarat WAJIB di `/settings/keanggotaan`: donasi → "Gabung dan infaq" (tidak disebut iuran),
  produk → "Gabung dan bayar", keduanya → "Gabung, bayar, dan infaq", tanpa syarat wajib → "Gabung".
- Tagihan menunggu dari donasi saja disebut "infaq" (`joinWording` di `lib/membership-config.ts`).

## Perbaikan: "pendaftaran belum selesai" tidak terbaca (2027-01-01)
Temuan: anggota yang sudah mengisi data diri berhenti. Di forum mereka hanya melihat lapisan hijau di kartu anggota, karena
tanpa tanda `forum_intent` tidak ada popup maupun kartu langkah.

- **Langkah mengikuti syarat forum itu** (tidak berubah): data diri → data direktori yang modulnya aktif → gabung
  (infaq/bayar sesuai pengaturan) → persetujuan bila diminta.
- **Yang hanya mampir** di forum (belum mendaftar) sekarang juga mendapat kartu dan popup, **bisa ditutup**, dengan judul
  "Anda belum menjadi anggota". Ini mengganti aturan "yang mampir tidak diganggu".
- **Popup wajib** tetap hanya untuk pendaftar. Tambahan cara jadi pendaftar: mengisi data diri di forum itu saat datanya
  belum lengkap. Orang yang datanya sudah lengkap lalu mengoreksi profil tidak ditandai.
- Popup dan kartu memakai satu tampilan: judul "Pendaftaran Anda belum selesai", "Langkah X dari N" + batang kemajuan,
  pilihan langsung berupa tombol, dan langkah sesudahnya.
- Lapisan hijau di kartu anggota disembunyikan selama kartu langkah tampil (tetap dipakai untuk ditangguhkan/ditolak).
- Label di bawah nama pada forum: "Pendaftaran belum selesai" (dulu "Lengkapi Data"). Tanpa migration.
- **Tombol "Tidak mau gabung"** (forum, belum jadi anggota): popup berhenti, popup wajib pun bisa diakhiri; di `/akun`
  tinggal satu baris dengan "Saya mau gabung". Disimpan di kunci `forum_intent` yang sama (`declined`). Dibatalkan hanya oleh
  tindakan sadar: daftar di forum itu atau membuka `/gabung`. Alasan: anggota IKPM yang cuma mau belanja.
- Sedang menunggu (konfirmasi pembayaran / persetujuan pengurus): tanpa popup, cukup kartu.
