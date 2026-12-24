# Rencana Peta (Google Maps)

> Status: **Tahap 1 kode selesai 2026-12-24** (rencana disetujui user). Belum push/deploy, peta belum dilihat dengan key asli. Tahap 2 belum.

## 1. Keputusan user (2026-12-24)
1. Pakai **Google Maps** (user sudah membuat API key).
2. Peta sebaran **publik**, hanya **jumlah per kabupaten/kota**. Tanpa nama, daftar orang, atau titik alamat.
3. Cakupan **per tenant**. IKPM Pusat menampilkan seluruh IKPM.
4. Lokasi usaha/pesantren di profil: pemilik punya saklar **tampilkan/sembunyikan** (seperti telepon).

Catatan teknis untuk #3: tenant tipe `pusat` sudah otomatis berisi semua anggota di `tenant_memberships`, jadi cakupan
biasa (`tenant_memberships.tenant_id`) sudah cukup. Tidak perlu pengecualian ADR.

## 2. Tahap 1: peta sebaran di `/{slug}/statistik`
- Pilihan lapisan: Anggota · Usaha · Pesantren · Profesional (mengikuti toggle modul ekosistem tenant).
- Satu bulatan per kabupaten/kota berisi angka. Cakupan status sama dengan `computeMemberStatistics`.
- Server hanya mengirim `{nama kabupaten, lat, lng, jumlah}`. Tidak ada ID/nama anggota di payload.
- Yang wilayahnya kosong atau di luar negeri tidak masuk peta; jumlahnya ditulis di bawah peta.
- **Titik tengah kabupaten** belum ada di `ref_regencies`: migration `0106` menambah `latitude`, `longitude`,
  diisi sekali dari data terbuka (sumber dan lisensi dipilih saat implementasi, dicocokkan dengan kode Kemendagri).
  Tidak diambil dari Google Geocoding karena syaratnya membatasi penyimpanan hasil.
- Peta dimuat hanya saat bagiannya terlihat di layar. Bila peta gagal (kuota habis, key salah), tabel statistik tetap tampil.

## 3. Tahap 2: pin lokasi di profil usaha dan pesantren
- Migration: `addresses.latitude`, `addresses.longitude` (NULL); `show_map boolean NOT NULL DEFAULT false` di
  `member_businesses` dan `member_owned_pesantren`.
- Form anggota **dan** form admin: cari tempat atau "Pakai lokasi saya", geser pin, saklar "Tampilkan peta di profil".
- Halaman detail publik: peta kecil + "Petunjuk arah", hanya bila saklar menyala.
- **Penyaringan di server**: saat saklar mati, koordinat tidak ikut di halaman, API, maupun ekspor publik.
- Sebelum implementasi: baca syarat Google Places soal menyimpan koordinat hasil pencarian.

## 4. Konfigurasi
- `GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_MAP_ID` dibaca server saat runtime lalu diteruskan ke komponen peta; ditambahkan ke
  `.env.example` tanpa nilai. Key peta pasti terlihat di browser: pengamannya pembatasan domain + API + **kuota harian**.
- Setiap custom domain tenant baru harus ditambahkan ke pembatasan domain key.
- Places API (New) baru dipakai di Tahap 2.

## 5. Risiko
- Halaman publik bisa dimuat bot: kuota harian wajib dipasang sebelum deploy.
- Kabupaten dengan 1 usaha: angkanya bisa dicocokkan dengan direktori publik (yang memang sudah menampilkan kabupaten),
  jadi tidak membuka informasi baru.

## 6. Status Tahap 1 (2026-12-24)
- Berkas: `lib/peta-sebaran.ts` + `.server.ts`, `components/statistik/peta-sebaran.tsx` (`@vis.gl/react-google-maps`),
  `statistik/page.tsx`, migration `0106_ref_regencies_coordinates.sql`, uji `scripts/smoke-peta.ts` (DB lokal).
- Koordinat: [cahyadsn/wilayah](https://github.com/cahyadsn/wilayah) (MIT), 514/514 kabupaten.
  Instalasi baru: jalankan ulang `0106` SETELAH `ref_regencies` terisi.
- Tanpa `GOOGLE_MAPS_API_KEY` bagian peta tidak tampil. `GOOGLE_MAPS_MAP_ID` kosong memakai `DEMO_MAP_ID` (hanya untuk uji).
- Deploy: migration `0106` WAJIB sebelum build (skema Drizzle sudah membaca kolom baru).
- Cek keamanan: halaman publik, payload hanya agregat; tidak ada route/action baru.
- Belum: penggabungan per provinsi saat peta dilihat dari jauh (bulatan Jawa akan bertumpuk di IKPM Pusat).

## 7. Tahap 2 — rancangan rinci (2026-12-25, sebelum kode)

**Data — migration `0108` (WAJIB sebelum build):**
- `addresses.latitude`, `addresses.longitude` `double precision NULL`; CHECK: keduanya kosong atau keduanya terisi dan dalam rentang.
- `member_businesses.show_map`, `member_owned_pesantren.show_map` `boolean NOT NULL DEFAULT false`.

**Simpan — satu jalur `lib/member-data/collections.server.ts`** (dipakai form anggota dan admin):
- Koordinat hanya diubah bila dikirim (import/klien lama tidak menghapus pin). `null` = hapus pin, `show_map` ikut mati.
- Divalidasi di server (angka berhingga, rentang benar), dibulatkan 6 desimal.
- Admin yang mengisi untuk anggota **berakun** tidak bisa menyalakan `show_map` — aturan sama dengan saklar tampil
  telepon (`stripPublicFlags`, ADR-0007). Saklar milik anggota.

**Tampil publik** (`/usaha/{id}`, `/pesantren/{id}`): peta kecil + "Petunjuk arah", hanya bila `show_map` menyala DAN
pin ada. Penyaringan di server: saat mati, koordinat tidak masuk HTML, payload komponen, maupun API publik.
Peta sebaran `/statistik` tidak berubah (tetap hanya jumlah per kabupaten).

**Isi pin:** satu komponen `LocationPicker` bersama (form usaha/pesantren anggota dan admin): peta dibuka di kabupaten
alamat (koordinat 0106), ketuk/geser pin, "Pakai lokasi saya", "Hapus pin", saklar "Tampilkan peta di profil".
Tanpa key Maps: bagian ini tidak tampil, data pin lama tidak tersentuh.

**Pencarian nama tempat (keputusan user 2026-12-25): seperti ACF** — Places API (New); pilih hasil → pin langsung terpasang,
bisa digeser. Catatan yang sudah disampaikan dan diterima user: syarat Google membatasi penyimpanan koordinat hasil mereka.

**Uji:** `smoke-peta-pin.ts` (simpan, hapus, tidak terhapus bila tak dikirim, saklar admin, penyaringan publik),
type-check, build, audit `security-auditor` (lokasi = data pribadi).

## 8. Status & Audit Keamanan Tahap 2 (2026-12-25)
Selesai kode, belum push/deploy. Diuji: `smoke-peta-pin.ts`, type-check, build, halaman publik (koordinat tidak ada di
HTML saat saklar mati), pencarian tempat + geser pin di browser (halaman uji sementara). BELUM diuji: form anggota/admin
dalam keadaan login, "Pakai lokasi saya".

`security-auditor`: 0 Critical/High, 1 Medium, 1 Low — keduanya DIPERBAIKI:
- admin bisa memindahkan pin yang sedang tampil → kini memindahkan pin anggota berakun mematikan `show_map`;
- `/api/ref/maps-config` kini wajib login.
Di Google Cloud (tidak bisa dicek dari kode): Places API (New) masuk daftar API key, pembatasan domain, kuota harian.
**Deploy:** migration `0108` DULU, baru `bun install && build`.
