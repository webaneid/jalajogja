# Rencana: Pendaftaran Organisasi di Platform Jalakarta

Status: **rencana, belum ada kode** (2027-01-01).

## 1. Prinsip
- Platform **tertutup, khusus organisasi IKPM Gontor**.
- **Ajukan, lalu disetujui.** Tenant baru dibuat hanya setelah platform admin menyetujui. Bukan pendaftaran langsung jadi.
  Saat dikerjakan, catat sebagai ADR baru (mengubah "tidak ada self-service" di CLAUDE.md).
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

## 3. Alur
1. Buka `jalakarta.com/daftar`, isi formulir (tanpa harus login).
2. Jenis organisasi: Cabang (dari daftar resmi PP IKPM), Forum, atau Marhalah (tahun lulus, dan awal/akhir untuk 1999).
3. Isian: nama organisasi, alamat web (`jalakarta.com/{nama}`), nama pemohon, email, nomor WhatsApp, jabatan, stambuk,
   sudah punya domain sendiri atau belum (kalau ya, nama domainnya), dokumen.
4. Email konfirmasi berisi tautan. Pengajuan baru masuk antrean setelah tautan diklik.
5. Pemohon melihat status lewat tautan itu.
6. Platform admin: **setujui / minta perbaikan / tolak** (dengan alasan). Keputusan dikirim lewat email.
7. Disetujui: tenant dibuat, pemohon menjadi owner, email berisi tautan membuat kata sandi.

## 4. Keamanan
- Dokumen di bucket privat, hanya bisa dibuka platform admin; ukuran dan jenis berkas diperiksa di server.
- Formulir publik: Turnstile + batas pengiriman per IP dan per email.
- Tautan status dan kata sandi memakai token acak, disimpan dalam bentuk hash, ada masa berlaku.
- Data yang diketik pemohon **tidak** boleh otomatis menautkan ke data anggota yang sudah ada. Tautan otomatis hanya bila
  email anggota sama dengan email yang sudah dikonfirmasi; selain itu admin yang memilih.
- Alamat web: daftar kata terlarang (`app`, `platform`, `api`, `admin`, `daftar`, `login`, dst) dan diperiksa ulang saat disetujui.
- Satu tenant per cabang resmi dan per marhalah.
- Keputusan mencatat siapa dan kapan.

## 5. Tahapan
| Tahap | Isi |
|---|---|
| 1 | Pengaturan platform: nama, logo, brand color, email, nomor WhatsApp (kontak), alamat |
| 2 | Halaman depan `jalakarta.com`: penjelasan, syarat, tombol Daftar, ketentuan layanan dan privasi |
| 3 | Formulir pengajuan + antrean persetujuan + email |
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
