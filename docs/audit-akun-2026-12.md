# Audit Modul Akun (publik / non-anggota) + Login Google — 2026-12-26

Status: **temuan saja, belum ada kode yang diubah.** Dibaca dari kode, belum diuji jalan. Path relatif `apps/web/`.

## 1. Kritis

**K1 — Pengambilalihan akun anggota/pengurus** (diverifikasi ulang di kode).
1. Daftar "non anggota" memakai email sendiri + nomor HP korban (`api/akun/register` hanya cek `profiles`; nomor tak diverifikasi server).
2. Minta OTP `reset_password`/`login` untuk nomor itu di tenant yang WA-nya terverifikasi tetapi sakelar OTP mati (default mati) atau kirim gagal.
3. Cadangan email (`send-otp` → `lib/account-otp.server.ts`) mengirim kode ke email akun penyerang (`findUserByPhone` mendahulukan `profiles`).
4. Penyerang mengganti nomor profilnya (`api/akun/profile-data` PATCH, tanpa pemeriksaan).
5. `verify-otp`/`login-via-otp` mencari ulang pemilik nomor → akun korban.

Perbaikan: (a) cadangan email hanya untuk klaim; (b) OTP menyimpan `userId` tujuan saat dikirim; (c) tolak nomor milik akun/anggota lain di `register` dan `profile-data` (pakai aturan `phoneTaken` jalur Google); (d) tolak bila satu nomor cocok >1 akun.

## 2. Tinggi

- **T1 — Batas OTP per nomor tidak bekerja:** baris belum terpakai dihapus sebelum menyisipkan yang baru, jadi hitungan "3 per jam" tidak naik; `verify-otp` hanya dibatasi per IP.
- **T2 — Checkout tamu dengan email korban** (tiket tunggal) bisa diarahkan ke invoice korban yang masih menunggu (`cart/actions.ts` deteksi duplikat memakai identitas tak terbukti).

## 3. Sedang

- Transaksi tamu tertaut ke akun orang lain hanya dari email/nomor (`resolveIdentity`).
- Reset password tidak mencabut sesi lama (`lib/auth.ts`, `revokeSessionsOnPasswordReset`).
- `/api/auth/sign-up/email` terbuka publik; `createFirstOwnerAction` menjadikan akun ber-email sama sebagai owner.
- Akun publik terhapus (soft delete) masih bisa login, `profile-data` masih baca-tulis.
- Unggah media anggota: `tenant` tidak divalidasi, SVG mentah diterima.

## 4. Rendah

Klaim OTP tanpa `isNull(betterAuthUserId)`; OTP memakai `Math.random`.

## 5. Fungsional dan arsitektur vs kode

- **F1 — Akun buatan admin tanpa password buntu:** tidak bisa login, lupa password, maupun daftar ulang (email/HP dianggap terpakai).
- **F2 — "Akun Belum Terhubung"** menyuruh daftar sebagai Anggota IKPM, salah untuk akun publik terhapus.
- **F3 — Akun Google-only** memakai form "Ganti Password" yang pasti gagal (tanpa password lama), pesan berbahasa Inggris.
- **F4 — `profile-data` PATCH:** nomor bisa kosong/sembarang; nomor dobel → error 500 "Gagal menyimpan".
- **F5 — Anggota yang memilih "Non Anggota"** tidak diperingatkan (hanya Google/manual jalur anggota yang mencari data lama) → identitas ganda, data lama tak bisa diklaim.
- **D1 — Dokumen basi:** `arsitektur-akun.md` menyebut admin tenant mana pun bisa hapus akun publik (sudah dibatasi `checkProfileDeletion`); `arsitektur-akun.md` menyebut lupa password lewat email saja.

## 6. Keputusan produk (belum diputuskan)

Jalur "Anggota IKPM" tanpa klaim tidak memverifikasi apa pun: siapa pun jadi `members` + keanggotaan `active` di tenant cabang/marhalah (harga dan tiket khusus anggota).

## 7. Sudah baik

Token Google diverifikasi server; penyambungan akun lama wajib password; klaim anggota lewat OTP ke nomor tercatat; transaksi/event/alamat/media mengambil pemilik dari sesi; redirect login aman.

## 8. Rencana Tahap 1 — tutup lubang keamanan (disetujui user 2026-12-26)

Tanpa migration. Tidak termasuk: jalur naik jadi anggota (dokumen tersendiri), temuan Medium/Low, fungsional F1–F5.

| Temuan | Perbaikan |
|---|---|
| K1 | Cadangan email OTP HANYA untuk klaim akun (`type=register` + `claimMemberId`). Login/reset tidak pernah lewat email. |
| K1 (varian) | `claimMemberId` pada `type` selain `register` diabaikan (tadinya kode login nomor orang lain bisa terkirim ke email data anggota pengirim). |
| K1 | `findUserByPhone`: nomor yang cocok dengan >1 akun → tidak dipakai masuk/reset (fail-closed). |
| K1 | Daftar publik, daftar anggota baru, dan ubah profil publik menolak nomor milik akun/anggota lain (`phoneTaken`, dipakai bersama daftar Google). |
| T1 | OTP lama dikedaluwarsakan, bukan dihapus, sehingga batas 3 per jam per nomor terhitung; tebakan `verify-otp` dibatasi per nomor; kode dari `crypto.randomInt`. |
| T2 | Deteksi tagihan tiket ganda hanya memakai identitas terbukti (sesi, atau nomor lolos OTP). Email ketikan tidak dipakai. |

Akibat bagi pengguna: WhatsApp mati → tidak bisa masuk/reset lewat nomor HP (masih bisa email + password, Google, tautan reset email).
Nomor yang tercatat di data anggota tidak bisa dipakai daftar sebagai akun publik; diarahkan klaim atau masuk.

Uji: `apps/web/scripts/smoke-akun-phone.ts` (DB lokal), harus gagal dulu sebelum perbaikan.

### Status tahap 1 (2026-12-26): SELESAI KODE, belum push/deploy, belum uji browser

Tambahan dari audit ulang (`security-auditor`), semua diperbaiki:
- **Critical:** kode klaim tidak diikat ke anggota yang dituju → diikat lewat baris `verification` `claim-otp:{idOtp}`; klaim anggota berakun ditolak; `member-contact` menolak nomor baru milik orang lain.
- **High:** kode checkout bisa dipakai di tenant lain → `verify-otp` mewajibkan slug sama; token checkout berisi `slug|nomor`.
- Nomor dipakai >1 akun → pesan khusus (409); format nomor divalidasi; pesan server tampil di `/akun/data`.

## Audit Keamanan
2 putaran `security-auditor`; putaran kedua: 0 Critical/High tersisa dari perubahan ini. Uji `smoke-akun-phone.ts` (gagal sebelum perbaikan, lulus sesudah), `smoke-google-register.ts`, type-check, build: lulus.

Diterima / tidak diubah: pemegang HP gateway WA tenant bisa membaca kode (§ 12.2 upgrade anggota); baris OTP terhitung walau kirim gagal; batas per nomor bisa dipakai orang lain untuk menunda OTP korban; tamu tanpa kanal OTP tidak lagi dideteksi tagihan tiket gandanya; token verifikasi checkout yang terbit sebelum deploy harus diulang.

## 9. Tahap 2 — sisa temuan (2026-12-26): SELESAI KODE, belum push/deploy

| Temuan | Perbaikan |
|---|---|
| Sedang: tagihan tamu tertaut dari email ketikan | `checkoutAction` tidak lagi menautkan lewat email (hanya sesi / nomor lolos OTP). Akibat: tamu yang hanya cocok email tidak muncul di riwayat akunnya. |
| Sedang: reset password | `revokeSessionsOnPasswordReset` |
| Sedang: `/sign-up` publik | ditolak di route handler |
| Sedang: akun terhapus | `profile-data` mengecualikan `deletedAt` |
| Sedang: unggah media anggota | tenant harus ada & aktif; SVG ditolak |
| Rendah: klaim di jalur daftar | cek pengurus + update atomik |
| F1 | akun buatan admin selalu punya login (password acak bila kosong) |
| F2 | teks `/akun-error` |
| F3 | akun Google: tombol kirim tautan atur password |
| F4 | tahap 1 |
| F5 | jalur upgrade (`rencana-akun-naik-anggota.md`) |
| **Critical (ditemukan audit akhir, sudah lama ada)** | `registerAction` (buat tenant) bisa dipanggil user login biasa → ditutup di server |
| Sedang (audit akhir) | owner pertama dari akun yang sudah ada: perlu konfirmasi, password & sesi lama dibuang |

Uji browser lokal: daftar publik → ajakan di `/akun` → upgrade → `/akun/lengkapi` berhasil. Belum diuji di browser: klaim
dengan OTP, klaim/daftar lewat Google, tautan atur password, panel platform, form akun admin.
Perubahan setelah audit akhir (penutupan `registerAction`, konfirmasi owner) belum diaudit ulang oleh subagent.

## 10. Audit notifikasi seputar akun (2026-12-26): N1–N8 SELESAI KODE, belum push/deploy

Dari pembacaan kode (pesan layar + WA/email). Notifikasi tagihan/toko/event/donasi tidak diaudit.

| # | Tingkat | Temuan | Lokasi | Usul |
|---|---|---|---|---|
| N1 | Tinggi | "Selamat Datang" dikirim SETELAH wizard 3 langkah selesai, isinya "Lengkapi profil Anda" | `api/akun/member-education` + `member_welcome` | ganti isi default |
| N2 | Sedang | Anggota baru bisa menerima dua pesan: "Selamat Datang" dan "Keanggotaan Aktif" | idem + `membership-activated` | satu pesan saja (keputusan user) |
| N3 | Sedang | "Anda dapat menggunakan Nomor induk ini" tampil walau yang dicek email/nomor, atau pencarian gagal | `register-form.tsx` | hanya untuk hasil cek nomor induk yang berhasil |
| N4 | Sedang | Layar OTP daftar baru menjanjikan "atau ke email"; cadangan email hanya ada untuk klaim | `OtpStep` | teks sesuai jalur |
| N5 | Sedang | Orang awam melihat pesan teknis: "WhatsApp Gateway belum dikonfigurasi", "belum diaktifkan admin" | `send-otp` | satu kalimat umum + jalan lain |
| N6 | Rendah | Akun khusus Google yang login pakai email hanya melihat "Email atau password salah" | `login-form.tsx` | tambah saran Masuk dengan Google / Lupa password |
| N7 | Rendah | "Nomor Anda belum terdaftar, silakan mendaftar" juga untuk alumni yang datanya ada tapi belum punya akun | login + lupa password | "belum punya akun" |
| N8 | Rendah | `slug` untuk pesan "Selamat Datang" diambil dari body tanpa validasi | `member-education` | validasi tenant aktif + keanggotaan |

Catatan: daftar akun publik (form maupun Google) tidak mengirim notifikasi apa pun. Teks WA bisa sudah diubah per tenant:
perbaikan N1 pada default tidak menimpa teks kustom.

Keputusan user untuk N2: satu pesan saja (`lib/member-welcome.server.ts`). Pengiriman WA/email sungguhan belum diuji.

## Lupa password lewat email (2026-12-29)
Permintaan user: reset password jangan bergantung WhatsApp saja.
- `/{slug}/forgot-password`: pilihan **Lewat Email** (awal) dan **Lewat WhatsApp** sejajar; tab WhatsApp hanya bila gateway tenant tersedia.
- `/app/login` mendapat tautan "Lupa password?" → `/app/lupa-password` (email saja) → `/app/reset-password`. Kedua halaman ini dikecualikan dari penjaga sesi `/app/*` di middleware.
- Komponen bersama: `components/auth/email-reset-form.tsx`, `components/auth/new-password-form.tsx`. Tidak ada endpoint baru; tetap `/api/auth/request-password-reset` bawaan (jawaban sama untuk email terdaftar maupun tidak).

**Audit keamanan (security-auditor, 2026-12-29):** 0 Critical, 1 High, 3 Medium, 3 Low.
- Diperbaiki: **High** — `redirectTo` reset kini hanya menerima halaman `…/reset-password` (sebelumnya bisa mendarat di halaman berpelacak); jalur OTP memuat halaman penuh dan `/forgot-password` tanpa pelacak; email reset tidak ditunggu (beda waktu) dan nama di-escape; `no-referrer`; pesan galat 429.
- Pembatas laju (dikerjakan 2026-12-29): IP dibaca dari `X-Real-IP`; batas 3 permintaan/15 menit per email; di belakang Cloudflare perlu `scripts/nginx-cloudflare-realip.conf` di VPS. Audit ulang: 1 High (kunci memori tanpa batas panjang) + 1 Low (galat 500) diperbaiki; 1 Low diterima (orang lain bisa menghabiskan jatah email seseorang 15 menit — korban tetap menerima tautan sah, jalur WhatsApp tetap ada).
