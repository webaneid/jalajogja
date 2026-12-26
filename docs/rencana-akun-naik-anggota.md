# Rencana — Akun Publik Naik Menjadi Anggota IKPM

Status: **RENCANA, belum ada kode.** Dibuat 2026-12-26. Menunggu keputusan § 3.
Prasyarat: tahap 1 audit akun (`audit-akun-2026-12.md` § 8) sudah di-deploy.

## 1. Tujuan

Akun publik adalah **akun sementara**: orang bisa langsung belanja, donasi, atau ikut acara tanpa isian panjang.
Alumni/anggota IKPM didorong melanjutkan pendaftaran dari akun yang sama. Sebelum terverifikasi: tanpa fasilitas anggota.

Kondisi sekarang: tidak ada jalur mandiri. Admin hanya bisa menghapus permanen akun publik, orangnya daftar ulang,
dan riwayat transaksinya terputus. Jalur daftar "Anggota IKPM" (tanpa klaim) langsung membuat anggota aktif tanpa verifikasi.

## 2. Alur

Ajakan di `/akun` (khusus akun publik): "Alumni Gontor / anggota IKPM? Lanjutkan pendaftaran" → `/akun/naik-anggota`.
Daftar cepat (Google/isian singkat) tidak ditambah kolom.

**A. Data ditemukan (nomor stambuk; nama disamarkan) → langsung jadi anggota**
1. Bukti salah satu: OTP ke WA/email yang **tercatat di data anggota** (mekanisme klaim yang ada), atau
   akun Google ber-email dijamin Google yang sama persis dengan tepat satu data anggota.
2. Ditolak bila data itu sudah berakun, atau pemegang jabatan pengurus (lewat admin).

**B. Data tidak ditemukan, atau nomor/email lama tidak bisa dipakai → pengajuan**
1. Isian pendek: nama, jenis kelamin, tahun lulus (+periode untuk 1999), stambuk (opsional), catatan, persetujuan.
2. Status "Menunggu persetujuan". Tetap akun publik, tetap bisa bertransaksi. Satu pengajuan aktif per akun.
3. Pengurus menyetujui (buat anggota baru, atau sambungkan ke data lama yang dipilih pengurus) atau menolak dengan alasan.
4. Kelengkapan sisanya diisi belakangan lewat `/akun/lengkapi` yang sudah ada.

## 3. Keputusan yang dibutuhkan (rekomendasi ditandai)

| # | Pertanyaan | Rekomendasi |
|---|---|---|
| U1 | Data tidak ditemukan harus disetujui pengurus? | **Ya.** Tanpa itu label "anggota" tidak berarti. |
| U2 | Siapa yang boleh menyetujui? | **Pengurus cabang/marhalah** tempat diajukan, dengan izin ubah data anggota. Forum tidak, karena status anggota IKPM berlaku di semua tenant. |
| U3 | Jalur daftar "Anggota IKPM" lama (form & Google) | **Ikut aturan sama:** buat akun publik + pengajuan, bukan langsung anggota. |

Akibat U2: orang yang mengajukan dari forum diarahkan ke cabangnya (pilih cabang di isian).

## 4. Proses naik (satu transaksi database)

1. `members.better_auth_user_id` = user yang sama → login Google/password tetap.
2. Gabung ke tenant (`joinTenantOnRegister`); forum tetap lewat `/gabung`. Anggota baru dapat nomor anggota lewat helper yang dipakai admin.
3. **Semua** schema tenant: `invoices`, `orders`, `donations`, `event_registrations` → `member_id` = anggota, `profile_id` = NULL.
4. `address_book`: pindah pemilik (constraint hanya satu pemilik; satu alamat default per orang).
5. Kontak data lama **tidak ditimpa**; yang kosong diisi dari akun publik bila tidak dipakai orang lain.
6. Baris `profiles` dihapus setelah semua rujukan dipindah (membebaskan email/nomor unik). Jejaknya disimpan di tabel pengajuan.

Login lewat nomor HP sesudahnya mengikuti nomor di data anggota.

## 5. Data & izin

Tabel baru `public.member_upgrade_requests` (**migration 0116, wajib sebelum kode**): akun, tenant, isian, `member_id` tujuan,
metode (`otp` | `google` | `approval`), status, pemutus, alasan, waktu. Jalur A juga dicatat di sini.

| Aksi | Siapa |
|---|---|
| Ajukan / klaim / batalkan | pemilik sesi akun publik (profil ditentukan server) |
| Lihat daftar, setujui, tolak | `getTenantAccess` + `canEdit(anggota)`, hanya pengajuan tenant sendiri |

Pengaman: rate limit per akun & per IP; persetujuan atomik (dua pengurus bersamaan hanya satu berhasil);
data berjabatan pengurus tidak bisa disambungkan lewat jalur ini.

## 6. Tahapan

| Tahap | Isi |
|---|---|
| P1 | Migration, proses naik (§ 4), jalur A, ajakan di `/akun` |
| P2 | Jalur B + halaman persetujuan pengurus + notifikasi keputusan |
| P3 | U3 (jalur daftar lama), teks `/akun-error` (F2), perbarui `arsitektur-akun.md` |

Uji: `apps/web/scripts/smoke-akun-naik.ts` (DB lokal): riwayat ikut pindah di semua tenant, akun orang lain ditolak,
pengurus tenant lain ditolak, persetujuan ganda, gagal di tengah tidak meninggalkan data setengah.

## 7. Tidak termasuk

Akun buatan admin tanpa password (F1), form ganti password akun Google (F3), temuan Medium/Low audit,
penggabungan dua data anggota yang sudah telanjur ganda.
