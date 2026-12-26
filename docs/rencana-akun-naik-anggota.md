# Rencana — Akun Publik Upgrade Menjadi Anggota IKPM

Status: **SELESAI KODE 2026-12-26, belum push/deploy/uji browser.** Arahan user 2026-12-26: upgrade = daftar anggota biasa, tanpa aturan atau
persetujuan khusus. Bedanya hanya orangnya sudah punya akun publik.
Prasyarat: tahap 1 audit akun (`audit-akun-2026-12.md` § 8) sudah di-deploy.

Akun publik = akun sementara bagi yang ingin belanja/donasi cepat. Sebelum upgrade: tanpa fasilitas anggota.

## 1. Alur

1. Di `/akun`, akun publik melihat ajakan "Alumni Gontor / anggota IKPM? Daftar sebagai anggota".
2. Halaman upgrade = isian daftar anggota yang sekarang, sudah terisi dari akun (nama, email, nomor), **tanpa password**.
3. Stambuk dicari seperti daftar biasa: data ketemu → klaim dengan OTP ke kontak tercatat; tidak ketemu → anggota baru.
4. Sesudahnya berlaku aturan masing-masing tenant, tidak ada yang baru:
   - cabang/marhalah: langsung tergabung, lalu diminta melengkapi data (`/akun/lengkapi`);
   - forum: lewat `/gabung` (syarat data lengkap, iuran, persetujuan bila forum itu mengaktifkannya).

Login (Google/password) tidak berubah.

## 2. Yang terjadi di database (satu transaksi)

1. Buat/klaim data `members`, sambungkan ke user yang sama.
2. Semua schema tenant: `invoices`, `orders`, `donations`, `event_registrations` → `member_id` terisi, `profile_id` NULL.
3. `address_book` pindah pemilik (satu alamat default).
4. Kontak data lama tidak ditimpa; yang kosong diisi dari akun bila tidak dipakai orang lain.
5. Baris `profiles` dihapus (riwayat sudah pindah).

Tanpa migration, tanpa tabel baru.

## 3. Aturan yang tetap berlaku

Profil ditentukan server dari sesi. Nomor milik orang lain ditolak (`phoneTaken`). Klaim data lama wajib bukti
(OTP, atau email Google yang dijamin), ditolak bila sudah berakun atau berjabatan pengurus. Rate limit.

## 4. Kerja

Satu tahap: proses upgrade (server) → halaman + ajakan → uji `apps/web/scripts/smoke-akun-naik.ts` (DB lokal:
riwayat ikut di semua tenant, data orang lain ditolak, gagal di tengah tidak meninggalkan data setengah) →
type-check, build, audit keamanan → perbarui `arsitektur-akun.md`.

Tidak termasuk: akun buatan admin tanpa password, form ganti password akun Google, `/akun-error`, temuan Medium/Low.

## Audit Keamanan (2026-12-26)

`security-auditor`: 1 High, 2 Medium, 2 Low. Diperbaiki:
- High: pemilik tiket belum lunas tersimpan di `invoice_items.description` → ikut dipindah (tanpa ini konfirmasi pembayaran gagal).
- Medium: klaim lewat Google hanya untuk `@gmail.com`; lainnya OTP.
- Medium: `revokeSessionsOnPasswordReset: true` (reset password mematikan sesi lain, berlaku semua pengguna).

Dibiarkan (Low): alamat isian akun publik tidak disalin ke alamat anggota (diisi di `/akun/lengkapi`); satu baris `tenants`
tanpa schema akan membuat upgrade gagal.

Kode: `lib/upgrade-member.server.ts`, `app/api/akun/upgrade-member`, `akun/jadi-anggota`. Uji: `smoke-akun-naik.ts`.
