# Daftar & Masuk dengan Google

Status: tahap 1 jalan — dikonfirmasi user dengan akun Google asli (2026-12-25). Commit perbaikan kalimat konfirmasi (8f52f49) belum push. Tahap 2 live — login dan daftar dikonfirmasi user (2026-12-25). "Lepas akun" (§ 9) belum dikonfirmasi.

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

### 2.1 Rincian tahap 2 (rencana eksekusi)
- **Akun baru dibuat hanya saat langkah 4 dikirim** (tidak ada akun setengah jadi, jadi tidak perlu alur "lanjutkan").
- Tombol Google di layar formulir daftar. Bila Gmail sudah punya akun → sama seperti masuk (§ 3).
- `POST /api/akun/google-register`: tanpa `submit` = periksa (tidak menulis apa pun); `submit` = buat akun.
  Email, nama, dan anggota yang diklaim ditentukan server dari token. Client hanya mengirim "ya, itu saya".
- Klaim: hanya `@gmail.com` atau token ber-`hd`; tepat satu anggota ber-email itu dan belum punya akun.
  Ada anggota ber-email itu yang sudah berakun → diminta masuk (sama dengan daftar biasa).
- Data anggota pengurus (atau yang punya undangan pengurus) tidak bisa diklaim lewat email → kode aktivasi.
- Nomor WhatsApp: wajib, format sah, ditolak bila sudah tercatat pada akun umum atau anggota mana pun.
  Saat klaim: bila data lama sudah bernomor, nomor tidak diminta dan tidak diubah (bisa diganti di Lengkapi Data).
- Akun dibuat tanpa password; password bisa dibuat lewat "Lupa password".
- Gabung tenant: fungsi yang sama dengan daftar biasa (forum dilewati). Tenant harus aktif.
- Tidak dikerjakan: verifikasi nomor (tahap 3), Google di `/gabung` dan checkout.
- Uji: `scripts/smoke-google-register.ts` (klaim oleh pihak tak berhak ditolak, nomor terpakai ditolak,
  periksa tidak menulis data).
- Sekalian: teks pilihan jalur daftar menjadi "Anggota IKPM Gontor" / "Non Anggota IKPM Gontor".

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
- ditolak bila sudah tercatat pada akun atau anggota lain (`findUserByPhone` memakai nomor untuk login OTP dan reset password).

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

## 8. Audit Keamanan tahap 2 (2026-12-25)
`security-auditor`: 0 Critical, 0 High, 3 Medium, 4 Low.
- Diperbaiki: data pengurus tidak bisa diklaim; nomor lama tidak ditimpa; nomor milik anggota belum berakun
  ditolak; email di luar Gmail/Workspace selalu minta password sebelum disambung; gabung tenant masuk transaksi,
  akun yatim dibersihkan.
- Sisa risiko (diterima, perlu diketahui): (a) klaim hanya bermodal email tercatat — bila email di data lama
  salah/milik keluarga, pemilik email itu bisa mengklaim, dan pengurus belum punya tombol melepas sambungan;
  (b) anggota berakun bisa mengisi email kontak milik orang lain sehingga orang itu diminta "masuk" (gangguan);
  (c) klaim di tenant cabang mengganti cabang utama (sama dengan daftar biasa); (d) dua pendaftaran bersamaan
  dengan nomor sama masih bisa lolos.
- Skrip: `scripts/smoke-google-register.ts` (tiga aturan dan empat temuan audit pernah terlihat gagal).

## 9. Lepas akun (pemulihan salah klaim)
Masalah: bila orang yang salah mengklaim data anggota, kode aktivasi hanya terkirim ke email login mereka.

| Siapa | Boleh melepas |
|---|---|
| Admin platform (owner/admin, bukan staff) — `/platform/anggota` | semua anggota berakun |
| Owner/ketua/sekretaris tenant — halaman edit anggota | akun **Google tanpa password**, milik anggota tenant itu (dibuat admin/import, daftar sendiri, atau cabang utamanya) dengan keanggotaan lain hanya otomatis selain cabang; bukan pengurus/produsen/akun sendiri |

Yang dilakukan (satu transaksi):
1. Sambungan anggota ↔ akun diputus; sesi dan sambungan Google dicabut; kode aktivasi lama dibuang.
2. Email kontak dikosongkan bila sama dengan email akun yang dilepas (supaya tidak diklaim ulang). Nomor HP/WA
   hanya dikosongkan bila admin mencentangnya.
3. Akun login yang tidak punya kaitan lain (bukan pengurus, produsen, atau akun umum) **dihapus** supaya emailnya
   bebas. Data anggota tidak ada yang dihapus.
4. Dicatat di `public.member_account_unlinks` (migration 0110): siapa, kapan, alasan, email/nomor lama.
5. Email pemberitahuan ke alamat akun yang dilepas.

Sesudahnya: admin membetulkan email, lalu memberi kode aktivasi seperti biasa.
Tidak dikerjakan: membatalkan perubahan data yang sempat dibuat orang yang salah; tombol pasang kembali.
Uji: `scripts/smoke-unlink-account.ts`.
Keduanya boleh sekaligus mengisi email pemilik yang benar (dicatat), sehingga pemiliknya bisa Daftar dengan Google.

### Audit (2026-12-25): 0 Critical, 1 High, 2 Medium, 3 Low
Diperbaiki: hak tenant dipersempit (tabel di atas) supaya cabang lain tidak bisa melepas dan tidak ada jalan
buntu; platform bisa mengisi email pengganti; pemeriksaan hapus akun di dalam transaksi; permintaan perubahan
tertunda dibatalkan.
**High diputuskan user (opsi B, "tenant harus mandiri"):** tenant hanya boleh melepas akun Google tanpa
password. Sisa risiko yang diterima: admin tenant bisa mengambil alih akun sah yang hanya memakai Google
(tercatat + email pemberitahuan). Orang salah yang sempat membuat password harus ditangani platform.
Verifikasi ulang: tidak ada Critical/High baru. Sisa Low: balapan edit cabang utama + hapus keanggotaan
import (belum diuji). Belum diuji di browser.
