# Rencana Peta (Google Maps)

> Status: **RENCANA 2026-12-24, belum ada kode.** Menunggu persetujuan user.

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
