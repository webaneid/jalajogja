# Rencana: Pendaftaran Organisasi di Platform Jalakarta

Status: **tahap 1–3 selesai kode, belum push/deploy** (2027-01-01). Keputusan: ADR-0016.

## 1. Prinsip
- Platform **tertutup, khusus organisasi IKPM Gontor**.
- **Ajukan, lalu disetujui.** Tenant baru dibuat hanya setelah platform admin menyetujui. Bukan pendaftaran langsung jadi.
  Dicatat di ADR-0016.
- Semua komunikasi tahap awal **lewat email**. WhatsApp otomatis menyusul.
- Biaya dan tagihan **nanti**, mengikuti modul yang dipakai, lewat sistem invoice terpusat **webane-admin**
  (sudah dipakai Jalawidya). Jangan membuat sistem invoice sendiri di Jalakarta.

## 2. Dokumen per jenis

| Jenis | Dokumen | Wajib? |
|---|---|---|
| Cabang | SK / dokumen pelantikan dari PP IKPM | Boleh dikosongkan |
| Forum | SK dari PP IKPM | Boleh dikosongkan |
| Marhalah | Surat pernyataan dari Ketua Marhalah (§ 7) | Wajib |

Tanpa dokumen, pengurus platform memverifikasi sendiri sebelum menyetujui. Marhalah boleh mendaftar.

## 3. Alur (diubah 2027-01-01: punya akun dulu, boleh pakai Google)
1. `jalakarta.com`: halaman depan dengan tombol **Masuk** dan **Daftar**.
2. Daftar dengan Google (email sudah terbukti) atau email + kata sandi (wajib klik tautan verifikasi di email).
   Yang sudah punya akun Jalakarta cukup masuk: satu akun untuk semua.
3. **Lengkapi data:** nama, nomor WhatsApp, stambuk (owner wajib anggota IKPM).
4. **Ajukan organisasi:** jenis (Cabang dari daftar resmi, Forum, Marhalah), nama, alamat web, jabatan, domain sendiri
   atau belum, dokumen (§ 2).
5. **Halaman status:** menunggu / perlu perbaikan / ditolak (dengan alasan) / disetujui. Keputusan juga dikirim email.
6. Platform admin: setujui, minta perbaikan, atau tolak.
7. Disetujui: tenant dibuat, pemohon menjadi owner, muncul tombol **Buka Dashboard**.

Setelah masuk: sudah punya organisasi → ke dashboard; belum → ke pengajuan.
Login Google yang sudah ada (`docs/arsitektur-login-google.md`) dipakai ulang, termasuk aturan penyambungan akun lama.

## 4. Keamanan
- Dokumen di bucket privat, hanya bisa dibuka platform admin; ukuran dan jenis berkas diperiksa di server.
- Formulir publik: Turnstile + batas pengiriman per IP dan per email.
- Akun email + kata sandi belum boleh mengajukan sebelum emailnya terverifikasi.
- Data yang diketik pemohon **tidak** boleh otomatis menautkan ke data anggota yang sudah ada. Tautan otomatis hanya bila
  email anggota sama dengan email yang sudah dikonfirmasi; selain itu admin yang memilih.
- Alamat web: daftar kata terlarang (`app`, `platform`, `api`, `admin`, `daftar`, `login`, dst) dan diperiksa ulang saat disetujui.
- Satu tenant per cabang resmi dan per marhalah.
- Keputusan mencatat siapa dan kapan.

## 5. Tahapan
| Tahap | Isi |
|---|---|
| 1 | Pengaturan platform: nama, logo, brand color, email, nomor WhatsApp (kontak), alamat |
| 2 | Halaman depan `jalakarta.com` + Masuk/Daftar (Google dan email), ketentuan layanan dan privasi |
| 3 | Lengkapi data, formulir pengajuan, halaman status, antrean persetujuan, email |
| 4 | Nanti: WhatsApp otomatis dari nomor platform; tagihan lewat webane-admin |

Catatan:
- Tabel `platform_settings` sekarang berisi "branding default IKPM" untuk kartu anggota. Identitas Jalakarta harus
  disimpan terpisah, jangan menimpa itu.
- Domain sendiri tetap dipasang manual di server; formulir hanya mencatat permintaannya.
- Data tahap 3: tabel baru `public.tenant_applications` (migration).

### Tahap 1 (dikerjakan 2027-01-01)
Migration `0138_platform_identity.sql`: kolom `brand_name`, `brand_logo_url`, `brand_color`, `contact_email`,
`contact_whatsapp` (E.164), `contact_address` di `platform_settings`. Form "Identitas Jalakarta" di `/platform/settings`;
simpan hanya owner/admin platform. Belum dipakai di halaman mana pun sampai tahap 2.
**Migration wajib sebelum kode** (kartu anggota membaca seluruh kolom tabel ini).

### Tahap 2 (rancangan teknis, 2027-01-01)
- Halaman (hanya di domain platform): `/`, `/daftar`, `/daftar/lanjut`, `/masuk`, `/masuk/lupa-password`,
  `/masuk/reset-password`, `/mulai`, `/syarat`, `/privasi`.
- **Akun baru dibuat setelah email terbukti.** Email: isi email → tautan (sekali pakai, 1 jam, disimpan hash di tabel
  `verification`) → isi nama, WhatsApp, kata sandi. Google: hanya bila Google menjamin emailnya (Gmail/Workspace),
  selain itu diarahkan ke jalur email.
- Setiap akun langsung punya identitas: anggota lama ber-email sama (aturan klaim sama dengan daftar Google di website
  organisasi) atau akun publik. Tidak membuat anggota baru di tahap ini.
- Jawaban formulir email selalu sama, terdaftar atau belum. Turnstile + batas per IP dan per email.
- Tanpa migration.
- Tahap 3: akun lama umumnya belum `emailVerified`; verifikasi lewat tautan sebelum boleh mengajukan.

## 6. Di luar cakupan
Pergantian owner saat kepengurusan berganti, paket dan harga, pemasangan domain otomatis.

## 7. Contoh Surat Pernyataan Marhalah

```
SURAT PERNYATAAN PERWAKILAN MARHALAH
Nomor: ............ (bila ada)

Yang bertanda tangan di bawah ini:

Nama              : ..........................................
Stambuk           : ..........................................
Jabatan           : Ketua Marhalah .................... (tahun lulus KMI)
Nomor WhatsApp    : ..........................................

dengan ini menyatakan bahwa:

Nama              : ..........................................
Stambuk           : ..........................................
Jabatan           : ..........................................
Email             : ..........................................
Nomor WhatsApp    : ..........................................

adalah perwakilan resmi Marhalah .................... untuk mendaftarkan dan
mengelola organisasi kami di platform Jalakarta (jalakarta.com).

Kami menyatakan bahwa:
1. Data di atas benar dan dapat dipertanggungjawabkan.
2. Perwakilan tersebut bertindak atas nama marhalah, dan data anggota hanya
   dipakai untuk keperluan organisasi.
3. Apabila perwakilan berganti, kami akan memberitahukannya kepada pengelola
   Jalakarta.

Demikian surat pernyataan ini dibuat dengan sebenarnya.

....................., .................... 20....

Yang menyatakan,                         Perwakilan yang ditunjuk,
Ketua Marhalah



(............................)            (............................)
Stambuk:                                 Stambuk:
```

Bila pemohon adalah Ketua Marhalah sendiri, sekretaris atau pengurus lain ikut menandatangani sebagai saksi.

## Tahap 3 — selesai (2027-01-01), belum push

- Migration **0139** (`tenant_applications`, `terms_acceptances`) wajib sebelum kode.
- Pemohon: `/mulai` (status) → `/mulai/pengajuan` (formulir). Platform: `/platform/pengajuan`.
- Inti di `lib/tenant-application.server.ts`; pembuatan tenant dipakai bersama lewat `lib/tenant-provision.server.ts`.
- Email harus terverifikasi. Akun lama memverifikasi lewat tautan yang hanya berlaku saat masuk di akun yang sama.
- Dokumen di bucket `private-platform-applications`, hanya owner/admin platform. Foto diubah ke WebP, PDF maks 5 MB.
- Disetujui: tenant dibuat, akun publik dijadikan anggota (aturan upgrade yang sama), lalu jadi owner. Data yang bentrok
  dengan anggota lain harus dirapikan dulu.
- Keputusan hanya dari status `menunggu` (klaim atomik). Bila server mati di tengah persetujuan, status tertinggal
  `diproses` dan harus dikembalikan lewat DB.
- Syarat & Privasi: teks di `lib/legal.ts` (versi `LEGAL_VERSION`, persetujuan dicatat). **Belum ditinjau penasihat
  hukum**; bentuk badan usaha Webane dan domisili pengadilan belum disebut.
- Belum: tagihan/biaya, WhatsApp otomatis, pemasangan domain (dicatat saja).
- Beda dari rancangan: data diri tidak punya halaman "Lengkapi data" tersendiri (nama/WhatsApp saat daftar, stambuk di
  formulir); sesudah masuk selalu ke `/mulai`, tidak otomatis ke dashboard; Turnstile hanya di formulir daftar (formulir
  pengajuan sudah wajib masuk + email terverifikasi + batas kirim).
