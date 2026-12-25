# Daftar & Masuk dengan Google

Status: tahap 1 jalan — dikonfirmasi user dengan akun Google asli (2026-12-25). Commit perbaikan kalimat konfirmasi (8f52f49) belum push. Tahap 2 belum mulai.

## 1. Tujuan dan prinsip
- Fasilitas **tambahan** supaya pendaftar lebih cepat. Daftar biasa, login password, OTP WhatsApp, dan lupa
  password **tetap seperti sekarang, tidak diubah**.
- Jalur Google **tidak memakai OTP**: kepemilikan email sudah dibuktikan Google.
- Berlaku untuk anggota, umum/wali santri, dan pengurus (`/app/login`, hanya masuk).

Data produksi 2026-12-25: 1.095 anggota; 429 punya akun; 958 berkontak Gmail (87%); 1.073 punya nomor.

## 2. Daftar dengan Google
1. Pilih **Alumni** atau **Umum / Wali Santri** (layar yang sudah ada).
2. Tombol **Daftar dengan Google** (di samping formulir biasa).
3. Cari data lama, hanya lewat email Google yang sudah terverifikasi:
   - Tepat satu anggota ber-email itu dan belum punya akun → "Apakah ini Anda?" (nama, angkatan). Ya → klaim.
   - Sudah punya akun → masuk (§ 3).
   - Tidak ada, atau lebih dari satu → lanjut sebagai pendaftar baru. Alumni yang datanya ber-email lain bisa
     memakai daftar biasa (OTP ke nomor tercatat) atau kode aktivasi dari pengurus.
4. Lengkapi data awal: nama (terisi), nomor WhatsApp (wajib), stambuk (alumni, opsional), centang syarat.
5. Lanjut ke `/akun/lengkapi` (alumni) atau `/akun` (umum), sama seperti sekarang. Aturan gabung tenant sama
   dengan daftar biasa (forum tetap lewat `/gabung`).

Akun Google yang belum menyelesaikan langkah 4 diarahkan kembali ke langkah itu, bukan ke `akun-error`.

## 3. Masuk dengan Google
- Akun sudah tersambung → langsung masuk.
- Akun ber-email sama tapi belum tersambung (429 akun lama): email mereka belum pernah diverifikasi, jadi
  **tidak boleh disambung diam-diam**. Disambung hanya dengan mengetik password sekali (password tetap berlaku).
  Lupa → "Lupa password" yang sudah ada, lalu sambungkan. Tidak ada jalan pintas tanpa password (audit).
- Reset lewat kode aktivasi pengurus mencabut sambungan Google.
- Belum ada akun → ke alur daftar § 2.
- `/app/login`: hanya akun pengurus yang sudah ada; tidak pernah membuat akun baru.

## 4. Aturan nomor WhatsApp
Nomor dari jalur Google belum diverifikasi. Karena itu:
- tidak bisa dipakai mengklaim data lama;
- ditolak bila sudah dipakai akun lain (`findUserByPhone` memakai nomor untuk login OTP dan reset password).

## 5. Teknis
- Tombol Google versi **ID token** (Google Identity Services), lalu `signIn.social({ provider: "google", idToken })`
  dari Better Auth 1.6.35. Cukup mendaftarkan tiap domain di "Authorized JavaScript origins" (tanpa redirect URI),
  sehingga domain sendiri (forbis.id) bisa. **Harus dibuktikan dulu lewat prototipe di satu domain.**
- `requireLocalEmailVerified` Better Auth **tetap aktif**; penyambungan akun lama (§ 3) lewat endpoint sendiri
  yang memverifikasi ID token di server.
- Env: `GOOGLE_CLIENT_ID`. Tanpa nilai ini tombol tidak tampil dan aplikasi berjalan seperti sekarang.
- Migration: tidak diperlukan (tabel `account` Better Auth sudah ada).
- Browser di dalam Instagram/Facebook ditolak Google → formulir biasa tetap tampil.
- Keamanan: batas laju di endpoint publik; memberId yang diklaim ditentukan server dari email token, tidak
  pernah dari input; klaim sekali jalan (`WHERE better_auth_user_id IS NULL`); tes dibuat gagal dulu; audit
  `security-auditor`.

## 6. Tahapan
| Tahap | Isi |
|---|---|
| 0 | Google Cloud: buat OAuth Client ID (Web), daftarkan domain, layar persetujuan. Prototipe tombol di lokal + satu domain |
| 1 | Masuk dengan Google (anggota, umum, pengurus) + penyambungan akun lama |
| 2 | Daftar dengan Google + klaim lewat email |
| 3 (ditunda, perlu keputusan) | Verifikasi nomor tanpa OTP: pendaftar mengirim pesan ke nomor tenant, sistem membalas kode pendek. Butuh webhook pesan masuk GOWA |

## 7. Audit Keamanan tahap 1 (2026-12-25)
`security-auditor`: 1 High, 2 Medium — semua diperbaiki (jalan pintas tanpa password dibuang; kode aktivasi
mencabut Google; email non-Gmail tanpa `hd` hanya bisa tersambung lewat password).
**Wajib di tahap 2:** klaim data lama lewat email Google hanya untuk `@gmail.com` atau token ber-`hd`.
Cacat better-auth 1.6.35: jalur ID token tidak membaca `disableSignUp` → dipakai `disableImplicitSignUp` + hook.
Risiko lama (bukan dari fitur ini): akun yang didaftarkan orang lain dengan email korban tetap memuat nomor HP
pendaftar walau password direset.
