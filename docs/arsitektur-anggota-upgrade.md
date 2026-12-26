# Upgrade Modul Anggota — Audit & Rencana

Ditulis 2026-12-24. Status: **Fase 0 selesai kode (2026-12-24), belum commit/deploy/uji browser.** Fase 1–4 rencana.

Sumber temuan: pembacaan kode (bukan uji jalan/eksploit). Yang belum dibaca penuh ditandai di § 5.

## 1. Permintaan

1. Evaluasi total menu Anggota: bug, keamanan, inkonsistensi.
2. Submenu: Dashboard, Data Anggota, Anggota Pending (daftar lewat URL tenant, belum lengkap/belum sesuai standar).
3. Data sesuai standar tenant (mis. Usaha, Pesantren, Profesional) bisa ditambah, diubah, dihapus dari admin.
4. UI detail anggota diperbaiki.
5. Semua yang bisa diisi anggota di front-end juga bisa diisi admin.

## 2. Temuan

### 2.1 Keamanan

| # | Tingkat | Temuan | Lokasi |
|---|---|---|---|
| K1 | Critical | `changeUserPasswordAction` tidak mengecek anggota milik tenant. Admin tenant mana pun (izin anggota penuh) bisa mengganti password anggota mana pun bila tahu ID-nya, termasuk orang yang menjadi pengurus tenant lain. ID anggota tampil di direktori publik. | `members/actions.ts` |
| K2 | Critical | `activateMemberAccountAction` juga tanpa cek tenant: bisa memasang email + password sendiri ke anggota yang belum punya akun. | `members/actions.ts` |
| K3 | Critical | `createProfileAction` dan `deleteProfileAction` tanpa cek izin dan tanpa cek tenant. Pengguna dashboard mana pun bisa menghapus permanen akun publik mana pun beserta login-nya. | `accounts/actions.ts` |
| K4 | High | Halaman detail dan edit anggota tidak mengecek izin. Peran tanpa akses anggota (mis. bendahara) tetap bisa membuka NIK dan kontak lewat URL. | `members/[id]`, `[id]/edit` |
| K5 | High | `/api/ref/tenant-members` hanya mengecek keanggotaan dashboard, mengembalikan NIK terdekripsi, HP, email. | `api/ref/tenant-members` |
| K6 | High | Bahkan setelah K1 ditutup: anggota bersifat lintas tenant, jadi admin satu tenant tetap bisa mengambil alih anggota bersama. Perlu keputusan (§ 4 P2). | desain |
| K7 | Medium | Halaman `accounts/[id]` mengambil profil hanya berdasarkan ID, tanpa batas tenant yang terlihat di query utama. | `accounts/[id]` |

### 2.2 Kehilangan data

| # | Temuan |
|---|---|
| D1 | Simpan Usaha = hapus semua lalu buat ulang (admin **dan** `/akun/usaha`). ID berubah: URL `/usaha/{id}` putus, tautan produsen (`source_id`) menggantung. Menurut skema, `mitras` dan `mitra_applications` ber-`ON DELETE CASCADE` ke usaha, jadi data mitra ikut terhapus. |
| D2 | Pola sama untuk Pesantren dan Profesional (ID berubah). |
| D3 | Penyimpanan tidak dalam transaksi (admin usaha/pesantren/pendidikan, `/akun` pesantren/profesional/pendidikan). Gagal di tengah = data lama hilang. Baris kontak/alamat/sosmed lama jadi yatim. |
| D4 | Dialog "Kelola Usaha/Pesantren" di halaman detail mengisi wilayah dan negara kosong: simpan = provinsi/kabupaten/kecamatan/negara terhapus. |
| D5 | Dialog Pesantren mengisi "HP/WA publik" = tidak; kontak usaha dari admin disimpan tanpa flag publik. Pilihan privasi anggota ter-reset. |
| D6 | Edit "Kontak & Alamat" tidak memuat flag publik dan negara: flag ter-reset, alamat luar negeri hilang. |
| D7 | Edit kontak menimpa `domicile_tenant_id` dengan tenant yang sedang mengedit. |
| D8 | Mengosongkan seluruh kontak/sosmed tidak tersimpan (nilai lama tetap). |

### 2.3 Fitur tidak setara admin vs front-end

| Data | Front-end | Admin |
|---|---|---|
| Profesional | ada | **tidak ada** (tidak tampil, tidak bisa diisi) |
| Pesantren | ada | hanya lewat dialog di detail; tidak ada di Edit maupun Tambah |
| Foto anggota | ada | tidak ada |
| Tambah anggota | — | hanya 2 langkah (identitas, kontak) |

Perbandingan per field (termasuk alamat tersimpan `/akun/alamat`, media, mitra) belum selesai; dikerjakan sebagai langkah pertama Fase 3.

### 2.4 Inkonsistensi & UX

- Daftar anggota tanpa jumlah total; tombol "Selanjutnya" muncul tiap kali baris pas 20; `page` tidak valid tidak ditangani.
- Label "Data Belum Lengkap" di daftar dihitung satu query per baris dan tidak bisa difilter.
- Forum memakai `forum_status`, cabang/marhalah memakai `status`; form edit tetap menampilkan `status` untuk forum.
- Daftar mandiri di cabang/marhalah langsung berstatus `active` tanpa data lengkap dan tanpa persetujuan.
- Detail: satu kolom sempit berisi baris label-nilai, tanpa foto, tanpa Profesional, nilai mentah (`registered_via`).
- Menu "Akun" (akun publik) berdiri terpisah dari "Anggota".

## 2.5 Arsitektur aman (target)

**Empat jenis data, hak tulis berbeda**

| Jenis | Contoh | Admin tenant boleh |
|---|---|---|
| Kredensial | email login, password | **tidak pernah mengisi**; hanya kirim undangan/reset ke kontak yang SUDAH tercatat |
| Identitas global | nama, NIK, tanggal lahir, angkatan | ubah bila anggota milik tenant (lingkup: P3) |
| Direktori | usaha, pesantren, profesional | tambah/ubah/hapus per entri, sesuai modul aktif |
| Keanggotaan tenant | status, nomor forum, tanggal gabung | penuh, hanya untuk tenant sendiri |

**Lapisan**

1. Guard tunggal: `requireTenant(slug, "anggota", level)` lalu `requireMemberInTenant(access, memberId)`.
   Dipakai halaman, action, dan API. Gagal = tolak (fail-closed).
2. Satu lapisan layanan `lib/member-data/*.server.ts` dipakai admin **dan** `/api/akun/*`: validasi,
   normalisasi telepon, enkripsi NIK, transaksi, update berdasarkan ID, cek entri milik anggota itu,
   flag privasi tidak berubah bila tidak dikirim. Satu aturan = satu tempat; kesetaraan admin/front-end
   terjadi secara struktural.
3. NIK: tersamar secara default; utuh hanya untuk izin `anggota:full`. `/api/ref/tenant-members` berhenti
   mengirim NIK kecuali mail merge memang memakainya (`bulk-recipient-picker` membaca field itu — cek dulu).
4. Jejak perubahan (`public.member_audit_logs`: pelaku, tenant, anggota, aksi, nama field — tanpa nilai
   sensitif). Butuh migration; keputusan P4.

**Skrip regresi wajib** (`apps/web/scripts/smoke-member-access.ts`, DB lokal): admin tenant B tidak bisa
membaca/mengubah/mengganti kredensial anggota tenant A; peran tanpa izin anggota ditolak; simpan usaha
mempertahankan ID, mitra, dan flag publik; gagal di tengah simpan tidak menghilangkan data.

**Proses:** tiap fase mengikuti `docs/SOP.md`. Retrofit keamanan lintas modul:
`docs/rencana-retrofit-keamanan.md`.

- **P4 — Jejak perubahan anggota** (1 migration): usul saya ya.

## 3. Rencana bertahap

| Fase | Isi | Migration |
|---|---|---|
| 0 | Tutup K1–K5, K7 | tidak |
| 1 | Simpan per entri (update berdasarkan ID, transaksi) untuk Usaha/Pesantren/Profesional/Pendidikan, admin + `/akun`; perbaiki D4–D8 | tidak |
| 2 | Submenu (pola layout Toko): Dashboard, Data Anggota, Anggota Pending | tidak (lihat P1) |
| 3 | Kesetaraan data: tab Profesional, Pesantren, Foto di Tambah/Edit, mengikuti modul ekosistem yang aktif per tenant; komponen form dipakai bersama dengan `/akun` bila memungkinkan | tidak |
| 4 | UI detail baru: header dengan foto/status/kelengkapan, tab, daftar kekurangan data, Tambah/Ubah/Hapus per entri | tidak |

Urutan ini disengaja: Fase 3–4 menambah tombol simpan, jadi D1–D3 harus beres dulu.

Dashboard Anggota (usulan isi): total, aktif, pending, belum klaim akun, anggota baru 30 hari, kelengkapan data, sebaran angkatan, jumlah Usaha/Pesantren/Profesional sesuai modul aktif.

## 4. Keputusan yang dibutuhkan

- **P1 — Isi "Anggota Pending".** Usulan: forum = `pending` (menunggu persetujuan) + daftar mandiri yang datanya belum lengkap; cabang/marhalah = daftar mandiri (`registered_via='self'`) yang belum lolos standar kelengkapan. Keluar otomatis begitu lengkap (dihitung, tanpa kolom baru). Data hasil import/input admin yang belum lengkap tetap di Data Anggota dengan label. Sub-pertanyaan: apakah pending disembunyikan dari Data Anggota?
- **P2 — Password & akun anggota dari admin.** Usulan: hapus "set password" oleh admin, ganti "kirim tautan reset" ke email/WA anggota; aktivasi akun = kirim undangan. Alternatif: pertahankan, batasi ke anggota yang hanya terdaftar di tenant ini dan bukan pengurus di mana pun.
- **P3 — Edit data bersama.** Identitas/usaha anggota berlaku di semua tenant. Apakah semua tenant tempat ia terdaftar boleh mengubah (perilaku sekarang), atau hanya cabang utamanya?

## 5. Belum diperiksa

`members/import` (hanya sebagian), isi wizard step 3–5 per field, halaman `/akun/{usaha,pesantren,profesional,lengkapi}` per field, `accounts/page`, dan uji di browser. Audit keamanan formal (`jalakarta-security-review`) dijalankan setelah Fase 0.

## 6. Fase 0 — aturan yang diterapkan

`lib/member-access.server.ts`. Admin boleh mengendalikan identitas login anggota (password, aktivasi, HP/WA/email)
hanya bila anggota ada di tenant ini, akunnya bukan pengurus/produsen (kecuali milik sendiri), dan:
- tenant ini membuatnya lewat admin, keanggotaan lain hanya `auto_*`; atau
- belum punya akun, dan (hanya terdaftar di sini, atau DIBUAT import tenant ini dengan keanggotaan lain hanya `auto_*`).

"Dibuat import" dibaca dari `import_batch_rows` (`data.existingMemberId` kosong), bukan dari `registeredVia`.
Undangan/aktivasi pengurus untuk anggota tanpa akun mengikuti aturan yang sama.

Halaman dan action anggota/akun memeriksa izin modul; akun publik dibatasi ke tenant.

## Audit Keamanan (2026-12-24, `security-auditor`)

Putaran 1: 2 Critical, 3 High, 4 Medium, 2 Low. Diperbaiki: undangan/aktivasi tanpa akun (Critical),
`customer-search` lintas tenant (Critical), akun produsen (High), akun publik memakai nomor anggota (Medium),
email kontak (Medium).

Putaran 2 (periksa ulang): perbaikan tidak bisa dilewati; ditemukan anggota hasil Import terkunci karena
semua anggota otomatis masuk IKPM Pusat (`auto_pusat`) — sudah diperbaiki dan diuji. Perbaikan terakhir ini
belum diaudit ulang oleh subagent. Sisa Medium-Low: pemegang `toko:full`+`anggota:full` bisa mencabut login
produsen lalu mereset password. Register publik belum memverifikasi nomor HP.

Belum (menunggu keputusan / di luar cakupan):
| Tingkat | Temuan |
|---|---|
| High | Import menautkan anggota asing → admin bisa baca NIK dan ubah data globalnya (P3) |
| Medium | `pengurus:full` (sekretaris) masih bisa memberi role `ketua`. Role `owner` sudah ditolak di semua jalur |
| Medium | Anggota buatan admin yang kemudian klaim sendiri masih bisa di-reset admin pembuatnya (P2) |
| Medium | `/api/ref/tenant-members` memberi HP/email/alamat ke peran surat/keuangan/event (disengaja untuk picker?) |
| Low | NIK utuh untuk `anggota:read`; smoke hanya menguji helper, bukan action/halaman |

## 7. Keputusan user (2026-12-24) dan rancangan lanjutan — BELUM dikerjakan

1. Admin tenant tertaut berhak mengedit data anggotanya, tetapi perubahan harus sepengetahuan anggota.
2. Owner hanya satu; tidak bisa diberikan lewat undangan/aktivasi/ubah role (sudah diterapkan).
3. Reset password oleh admin diganti mekanisme aktivasi (acuan: `~/sites/smartai` ADR-0015): admin tidak pernah
   mengisi password; pengguna membuka URL, memasukkan kode sekali pakai, lalu password baru.

### 7.1 Kode aktivasi / reset
- Kode acak, disimpan sebagai hash, sekali pakai, ada masa berlaku dan batas percobaan, pesan gagal seragam.
- Dua cara antar: kirim ke email/WA milik anggota, atau tampilkan sekali kepada admin.
- **Batas penting:** kode yang terlihat admin bisa dipakai admin sendiri. Maka tampilan kode hanya untuk akun yang
  lolos `canControlMemberIdentity`; selebihnya (pengurus, anggota bersama) hanya kirim ke kontak anggota.
- Menggantikan `changeUserPasswordAction` dan `activateMemberAccountAction`. Butuh 1 migration + ADR.

### 7.2 Persetujuan perubahan data (usulan, perlu konfirmasi)
- Anggota punya akun: perubahan admin atas data global disimpan sebagai **permintaan**, anggota menerima tautan
  (email/WA), berlaku setelah disetujui; kedaluwarsa 7 hari.
- Anggota belum punya akun: langsung berlaku, dicatat, diberi tahu bila ada kontak.
- Data keanggotaan milik tenant (status, nomor, tanggal gabung): tanpa persetujuan.
- Butuh tabel permintaan + jejak perubahan (menggantikan P4).

Urutan: Fase 1 (simpan per entri) → 7.1 → 7.2 → Fase 2–4. Persetujuan dibangun di atas simpan per entri.

## 8. Fase 1 — rancangan simpan per entri (2026-12-24)

`lib/member-data/collections.server.ts`, dipakai action admin dan `/api/akun/member-{business,pesantren,professional,education}`.

- Entri yang `id`-nya milik anggota itu → **diubah di tempat** (kontak/alamat/sosmed ikut diubah, bukan dibuat baru).
- Tanpa `id` atau `id` tidak dikenal → entri baru. `id` anggota lain tidak pernah tersentuh.
- Entri lama yang tidak dikirim → dihapus (pengguna membuangnya). Mitra ikut terhapus lewat CASCADE, seperti sebelumnya.
- Entri lama yang dikirim tapi tidak memenuhi syarat wajib → dibiarkan apa adanya.
- Satu transaksi, baris anggota dikunci. Flag publik tidak berubah bila tidak dikirim.
- Tanpa migration. Tidak dikerjakan: membersihkan baris kontak/alamat yatim lama.

### 8.1 Hasil (2026-12-24)

Selesai kode: D1–D8. Tambahan dari audit: action mengembalikan id (simpan kedua tidak membuat ulang), gagal muat di `/akun` memblokir simpan,
body tanpa daftar `entries` ditolak (maks. 50), wilayah tersimpan tampil di form admin, email disimpan huruf kecil.
Cek: type-check + build lulus; `smoke-member-data.ts` dan `smoke-member-access.ts` lulus; security-auditor 0 Critical/High.
Belum: uji browser, deploy.

**Audit — masih terbuka:**
- Medium (lama): daftar basi (dua orang/tab mengedit) masih bisa menghapus entri yang baru ditambah pihak lain. Usul: hapus hanya lewat `deletedIds` eksplisit.
- Low: admin tenant mana pun tempat anggota terdaftar bisa menyalakan flag publik kontak (perlu keputusan, terkait § 7.2).
- Low (lama): URL website/sosmed/gambar belum divalidasi skema; `slug` di `member-education` tidak divalidasi keanggotaan.
- Simpan kontak anggota (`upsertMemberContactAction`) belum dalam transaksi.

## 9. Kunci edit data anggota (disetujui user 2026-12-24)

Satu anggota = satu kunci; hanya satu orang/form yang boleh mengedit. Berlaku admin (semua tenant) dan `/akun`.

- Tabel `public.member_edit_locks` (migration 0098): `member_id` PK, `token` (per form), `user_id`, `holder_name`, `holder_tenant_id`,
  `expires_at`, `version`, `saved_token`.
- Ambil kunci saat form edit dibuka. Detak 30 detik, kedaluwarsa 2 menit; diam 15 menit = detak berhenti. Lepas saat form ditutup.
- Orang yang sama (tab lain/muat ulang) boleh mengambil alih kuncinya sendiri.
- Data basi: layar membawa `version` saat data dimuat; bila sudah berubah oleh form lain → ditolak, harus muat ulang.
- Semua simpan wajib memegang kunci (dicek + versi dinaikkan dalam satu UPDATE).
- Popup: admin tenant yang sama melihat nama; lainnya "pengurus lain" / "anggota ybs"; anggota melihat "Pengurus".
- Import Excel: anggota yang sedang terkunci dilewati dan dicatat.
- Deploy: migration 0098 DULU, baru kode.

### 9.1 Hasil (2026-12-24)

Selesai kode. Tambahan dari audit: detak tidak mengambil alih (tab lain → popup "Edit di sini"); import, ubah nama, dan aktivasi akun
menaikkan versi (`bumpEditVersion`); menutup popup tidak membuang ketikan.
Cek: type-check + build lulus; `smoke-member-lock.ts` (DB lokal) lulus; security-auditor 0 Critical/High. Belum: uji browser, deploy.
**Deploy:** migration 0098 DULU — halaman detail/edit anggota membaca tabel itu.
**Terbuka:** orang berizin bisa memegang kunci terus selama form dibuka dan dipakai (belum ada batas lama / lepas paksa).

## 10. Fase 2 — submenu Anggota (keputusan user 2026-12-24)

Urutan: submenu → § 7.1 (kode aktivasi) → push & deploy sekaligus.

- Dashboard `/members/dashboard`, Data Anggota `/members` (tetap), Anggota Pending `/members/pending`.
- **Pending = daftar sendiri (`registered_via='self'`) dan belum resmi.**
  - Forum: tanpa nomor anggota dan status bukan aktif (menunggu / ditolak). Nomor saja tidak cukup: tenant tanpa format nomor punya anggota aktif tanpa nomor.
  - Cabang/marhalah: belum lolos standar kelengkapan tenant (modul ekosistem aktif). Dihitung, tanpa kolom baru.
- Import dan input admin = sudah anggota (pending klaim), selalu di Data Anggota walau belum lengkap.
- Pending tidak tampil di Data Anggota; begitu memenuhi syarat pindah otomatis.

### 10.1 Hasil (2026-12-24)
Selesai kode, belum push/deploy/uji browser. `lib/member-pending.server.ts`, `lib/member-dashboard.server.ts`, `members/{layout,dashboard,pending}`.
Cek: type-check + build lulus; `smoke-member-pending.ts` (DB lokal) lulus; security review tanpa temuan.
Catatan: di cabang/marhalah, kelengkapan pendaftar mandiri dihitung tiap buka halaman Anggota — bila jumlahnya ribuan perlu disimpan/di-cache.

### 7.3 Rancangan implementasi 7.1 (2026-12-24)
- `public.account_activation_codes` (migration 0099): satu kode aktif per anggota; hash HMAC, berlaku 24 jam, 5 percobaan, sekali pakai.
- Admin: "Kirim ke anggota" (email/WA anggota) atau "Tampilkan kode" (hanya yang lolos `canControlMemberIdentity`). Admin tidak pernah mengisi password.
- Anggota: `/{slug}/aktivasi?k={memberId}` → kode + password baru. Belum punya akun → akun dibuat (email dari kontak; bila kosong, diisi di form).
  Sudah punya akun → password diganti, semua sesi dicabut.
- Action lama set-password dan aktivasi dihapus. Keputusan: ADR-0006.

### 7.4 Hasil (2026-12-24)
Selesai kode, belum push/deploy/uji browser. Dari audit: punya akun → kirim ke email **login**; tautan memakai `link_id` acak (bukan member_id);
kode batal bila akun berubah; penerbitan dibatasi; anggota tak terkendali hanya lewat email/URL platform.
Cek: type-check + build lulus; `smoke-activation.ts` (DB lokal) lulus. **Deploy:** migration 0099 dulu.

**Menunggu keputusan user:**
- Diputuskan user 2026-12-24 (diterapkan): "Tampilkan kode" hanya untuk anggota yang BELUM punya akun; yang sudah punya akun hanya lewat "Kirim".
- Disetujui user, dikerjakan SETELAH deploy ini: aktivasi pengurus (`settings`, `pengurus`) dan akun publik (`accounts`) pakai kode, bukan password isian admin.

### 7.5 Aktivasi pengurus lewat undangan (2026-12-24, disetujui user)
- Admin tidak mengisi password pengurus. Anggota yang belum punya akun diberi link undangan (7 hari); yang sudah punya akun langsung diberi role.
- Pengiriman: email otomatis bila ada; selain itu admin menyalin link atau membuka WhatsApp miliknya sendiri. **Tidak lewat gateway WA** (hemat token).
- Pengurus tetap tercatat saat disimpan; `officers.user_id` terisi saat undangan diterima.
- Undangan untuk anggota yang sudah punya akun hanya bisa diterima oleh akun itu sendiri.

### 7.6 Syarat jadi pengurus (2026-12-24, keputusan user)
Forum: punya nomor anggota forum di tenant itu. Tipe lain: punya nomor anggota IKPM. Berlaku untuk pilihan dan server
(`lib/officer-eligibility.server.ts`). Pengurus yang sudah ada tidak diubah.

### 7.7 Undangan wajib lewat verifikasi (2026-12-24, keputusan user)
- Semua anggota bernomor bisa dipilih jadi pengurus, termasuk hasil import yang belum klaim.
- Undangan HANYA bisa diterima oleh akun anggota itu sendiri. Belum punya akun → klaim & verifikasi dulu (`/{slug}/register`,
  OTP ke nomor terdaftar; atau kode aktivasi), lalu buka link lagi. Halaman undangan tidak lagi membuat akun.
- Pembatasan `mayAttachLogin` dihapus karena undangan tidak lagi bisa membuat akun. Menggantikan butir terkait di 7.5.

### 7.8 Siapa yang boleh mengundang pengurus (2026-12-24, keputusan user)
Owner, ketua, sekretaris (`canInviteOfficer`): undang, beri akses, batalkan undangan. Hapus akses & kelola role tetap owner/ketua.

### 7.9 Sekretaris setara ketua untuk Pengguna & Keanggotaan (2026-12-24, keputusan user; menggantikan 7.8)
`canManageMembership` (owner, ketua, sekretaris): undang, beri/hapus akses, ubah peran, Pengaturan → Keanggotaan.
Membuat/mengubah peran kustom tetap owner/ketua. `saveMembershipConfigAction` sebelumnya tanpa cek peran — ditutup.

### 7.10 Peran kustom — hasil cek 2026-12-24 (BELUM dikerjakan, menunggu persetujuan)
Permintaan user: peran kustom benar-benar berfungsi per modul: lihat, edit, atau juga hapus. **Jangan sampai terlupa.**

Kondisi: matriks 10 modul tersimpan dan terbaca (`getPermission`), level hanya Tidak / Sendiri / Lihat / Full.
- Tidak ada pemisahan edit dan hapus.
- Aksi tanpa cek izin modul (cukup punya akses dashboard): `letters/actions.ts` (hampir semua, termasuk hapus & TTD),
  `settings/website`, `updateFulfillmentStatusAction`/resi, laporan `finance`, `toko/mitra` (baca), `website/pesan`,
  route `media/*`, `wa/*`, `instagram/oauth/*`, `documents/[id]/file`, `letters/[id]/generate-pdf`, sertifikat event.
  Sebagian mungkin sengaja publik/terbuka — periksa satu per satu.
- Undang pengurus & Pengaturan tidak bisa diberikan ke peran kustom (bukan bagian matriks).

Rencana: (1) tutup aksi tanpa cek; (2) level baru "edit" di antara Lihat dan Full — `hasFullAccess` berarti boleh
tambah/ubah, `canDelete` baru untuk hapus (= Full); peran sistem tidak berubah; (3) sembunyikan tombol sesuai level;
(4) uji matriks peran × aksi.

### 7.11 Peran kustom — SELESAI KODE (2026-12-24), belum uji browser
- Level baru **Edit** (tambah/ubah, tanpa hapus); hapus hanya **Full**. `hasFullAccess` → `canEdit`; baru: `canDelete`, `canWrite`.
- Aksi & route admin yang tadinya tanpa cek kini dicek; `signLetterAction` & `getQurbanAnimalsAction` (tak terpakai) dihapus.
- UI: `components/dashboard/permission-context.tsx` (`Can`, `ReadOnlyNotice`); halaman "new" menolak tanpa hak tulis.
- Perubahan untuk peran bawaan: sekretaris (toko & keuangan "lihat") tak lagi ubah status pengiriman; bendahara (surat "sendiri")
  hanya ubah surat buatannya dan tak bisa hapus surat.
- Batas: tombol Simpan/Publish masih tampil bagi "Lihat" (ditolak server). Uji: `apps/web/scripts/smoke-permissions.ts`.
- Peran kustom tidak bisa diberi hak Pengaturan atau mengundang pengurus (bukan bagian matriks).

### 7.12 Audit sebelum push (2026-12-24): 0 Critical, 2 High — diperbaiki
Role sendiri tak bisa diubah; hapus media/asal kirim/TTD terbubuh butuh Full; PDF surat mengikuti lihat/pemilik;
terima undangan cek ulang syarat; halaman Pembayaran hanya owner/ketua; versi dokumen diikat ke dokumennya.
Keputusan user: sekretaris TETAP boleh memberi role `ketua` (yang mengurus sehari-hari owner & sekretaris).
**Terbuka:** ganti email anggota yang undangannya tertunda; slot TTD oleh level "Sendiri" gagal diam-diam; halaman settings lain belum diaudit bacanya.

## 10. Fase 3 — kelengkapan data di admin (rencana 2026-12-24)

**Tujuan:** semua yang bisa diisi anggota di `/akun` bisa diisi admin.

| Data | Cara |
|---|---|
| Pesantren | tab di Edit, form `Step5Pesantren` yang sama |
| Profesional | tab di Edit, komponen `/akun/profesional` yang sama (mode admin: simpan lewat server action, foto dari media tenant) |
| Foto profil | tab di Edit |
| Tambah anggota | selesai 2 langkah → langsung ke halaman Edit (semua tab) |

- Izin: `canEdit(anggota)` + anggota milik tenant + kunci edit. Sama dengan tab lain.
- Tab Pesantren/Profesional mengikuti modul ekosistem yang aktif di tenant.
- Validasi dan penyimpanan memakai `lib/member-data/*` yang sama dengan `/akun` (tidak ada aturan kedua).
- Tanpa migration. Tidak dikerjakan: alamat tersimpan (buku alamat pengiriman — milik pribadi anggota), media pribadi, mitra.

### 10.1 Hasil (2026-12-24)
Selesai kode. Type-check, build, smoke (data, akses, kunci, pending, izin) lulus. Audit: 0 temuan baru.
Belum uji browser — khususnya: tambah entri Profesional, pindah tab, kembali, simpan lagi.
**Terbuka (lama):** URL sampul/website/sosmed usaha-pesantren-profesional dan `photoUrl` dari `/akun` belum divalidasi server;
admin bisa menyalakan flag publik kontak (diselesaikan bersama persetujuan anggota, § 7.2).

## 11. Fase 4 — tampilan detail anggota (2026-12-24, selesai kode, belum uji browser)
Header (foto, status, nomor, aksi), daftar data yang kurang (cabang/marhalah), tab Ringkasan · Pendidikan · Usaha ·
Pesantren · Profesional (mengikuti modul aktif). Tombol ubah hanya untuk yang berhak; NIK tersamar tanpa `canEdit(anggota)`.
Halaman Edit menerima `?tab=`.

## 12. Persetujuan anggota (keputusan user 2026-12-24: pilihan A) — ADR-0007

| Perubahan admin | Anggota punya akun | Belum punya akun |
|---|---|---|
| Nama, NIK, tanggal lahir, angkatan (tahun+periode), HP/WA/email utama + flag publiknya | menunggu persetujuan | langsung berlaku |
| Data lain (alamat, sosmed, pendidikan, usaha, pesantren, profesional, foto) | langsung, anggota diberi tahu | langsung |
| Flag publik kontak pada entri usaha/pesantren/profesional | admin tidak bisa mengubah; anggota sendiri | seperti biasa |
| Status, nomor, tanggal gabung (milik tenant) | tanpa persetujuan | tanpa persetujuan |

- Admin yang mengubah datanya sendiri: langsung.
- Persetujuan di `/{slug}/akun/persetujuan`, **wajib login sebagai anggota itu** — tidak ada tautan bertoken.
- Tautan dikirim email ke alamat login; admin juga bisa menyalin / membuka WhatsApp manual. Tidak lewat gateway WA.
- Satu permintaan menunggu per anggota per tenant (perubahan berikutnya digabung); kedaluwarsa 7 hari; admin bisa membatalkan.
- Saat disetujui: bila nilai sekarang sudah beda dari saat diajukan → ditolak sebagai kedaluwarsa (tidak menimpa).
- Import: tidak mengisi kolom sensitif milik anggota yang sudah punya akun.
- Tabel `public.member_change_requests` (migration **0100**, wajib sebelum kode). Email pemberitahuan dibatasi 1 per jam per anggota per tenant.

### 12.1 Hasil dan audit (2026-12-24) — selesai kode, belum push/deploy/uji browser
Cek: type-check, build, `smoke-member-change.ts` + smoke anggota lain lulus. **Deploy: migration 0100 DULU.**
Audit: 1 High (isi permintaan bisa berubah setelah dilihat) dan 1 Medium (usulan tak bisa ditarik) diperbaiki; kode aktivasi
anggota berakun kini hanya lewat email platform ke email login (tanpa WA/SMTP tenant). Untuk anggota berakun, usulan
HP/WA/email tidak lagi ditolak pembatasan identitas — persetujuan yang jadi pengaman. Perbaikan ini belum diaudit ulang.
Belum: import tidak mengirim pemberitahuan.

**Terbuka — celah LAMA yang membuat persetujuan bisa dilewati (butuh keputusan user):**
| Tingkat | Celah |
|---|---|
| Critical | OTP login/reset dikirim lewat gateway WA tenant mana pun (`slug` dari body) → admin tenant bisa membaca kode dan masuk sebagai anggota/pengurus lain (`api/akun/send-otp`, `login-via-otp`) |
| High/Medium | `api/akun/login-via-otp` tanpa rate limit |

### 12.2 Aturan kanal (user, 2026-12-24): WhatsApp dulu, mati/gagal → email
Diterapkan: OTP login, reset, klaim akun (cadangan email PLATFORM ke alamat tercatat; `lib/account-otp.server.ts`), pemberitahuan
persetujuan/perubahan data. Batas percobaan `login-via-otp`. Tidak berubah: pendaftaran baru (email ketikan tak membuktikan nomor),
undangan pengurus (manual, perintah user sebelumnya), checkout (sudah berjenjang), `channel_mode` notifikasi pelanggan.
**Keputusan user (2026-12-24):** pengirim tetap nomor WA tenant masing-masing; tidak ada nomor platform. WA tenant tidak aktif →
login OTP & reset lewat WA tidak ditawarkan (pakai email). WA aktif tapi gagal kirim → kode ke email. Klaim akun → email.
**Risiko yang diketahui:** pemegang HP gateway tenant bisa membaca kode login/reset, termasuk untuk akun di luar tenantnya.

## 13. Filter "Data Belum Lengkap" di Data Anggota (2026-12-24)

**Tujuan:** pengurus bisa menyaring anggota yang datanya kosong untuk dikejar. Sekarang hanya label per baris (§ 3 di atas).

**Desain**
- Aturan kelengkapan inti diekstrak menjadi fungsi murni `missingCoreFields(member, contact)` di `lib/member-eligibility.ts`,
  dipakai `checkMemberEligibility` DAN daftar. Satu sumber aturan, perilaku lama tidak berubah.
- `lib/member-incomplete.server.ts`: satu query untuk seluruh anggota `active` tenant ini → daftar ID yang belum lengkap
  (menggantikan hitung per baris).
- Tombol toggle "Data Belum Lengkap" (`?incomplete=1`), bisa digabung dengan pencarian dan "Belum Klaim Akun".
  Chip "Tidak Aktif"/"Alumni" mematikan toggle (label hanya berlaku untuk status aktif).
- Hanya cabang/marhalah/pusat. Forum tidak punya label ini.

**Izin:** tidak berubah (halaman sudah `hasReadAccess(anggota)`). Tidak ada action/route baru.

**Tidak dikerjakan:** ekspor daftar, kirim pengingat, rincian field kosong di daftar (detail anggota sudah menampilkannya),
perbaikan pagination.

**Uji:** `scripts/smoke-member-incomplete.ts` (DB lokal): hasil massal = `checkMemberEligibility(id, [])` per anggota,
anggota tenant lain tidak ikut.

**Status 2026-12-25: kode selesai, belum push/deploy, belum uji browser.** Tanpa migration.

## Audit Keamanan (§ 13)
type-check + build bersih; smoke lulus. `security-auditor`: 0 Critical/High/Medium, 2 Low baru (penjaga DB lokal pada smoke,
`q` tanpa encoding di tautan baru) — diperbaiki. Temuan LAMA, belum dikerjakan: `?page=abc` menghasilkan offset NaN;
tautan filter lain di `members/page.tsx` tidak meng-encode `q`; tombol "Sebelumnya" hilang di halaman terakhir (pagination).
Penjaga "hanya localhost" pada smoke script lain belum diperiksa (DB produksi juga localhost).

**Perbaikan lanjutan (2026-12-25, diminta user):** tiga temuan lama di atas (offset NaN, `q` tanpa encoding, tombol
"Sebelumnya" hilang) SUDAH diperbaiki lewat `lib/members-list-url.ts` (uji `scripts/smoke-members-url.ts`); tombol
"Selanjutnya" hanya tampil bila memang ada data lagi.

## 14. Tombol Simpan/Publish disembunyikan untuk level "Lihat" (2026-12-25)

- Komponen `CanSave` (`permission-context.tsx`): menyembunyikan isinya HANYA bila ada konteks izin DAN user tak punya hak tulis
  di modul mana pun yang disebut. Tanpa konteks (portal produsen memakai form yang sama) tetap tampil.
- Modul per tombol mengikuti izin server action-nya (mis. resi/fulfillment: toko ATAU keuangan).
- Hanya tombol simpan/publish/draf. Penjaga sebenarnya tetap server; ini tampilan. Tidak ada action/route baru.
- Tidak termasuk: halaman Pengaturan, Ekosistem, Peran (bukan bagian matriks modul), tombol konfirmasi pembayaran sumber
  (toko/event, izinnya `canConfirmPayment`), portal produsen.
- Uji: `scripts/smoke-can-save.tsx` (render sebenarnya, per peran).

**Status 2026-12-25: selesai kode, belum push, belum uji browser.** `website-settings-client` ikut (izin `website`).

## Audit Keamanan (§ 14)
type-check + build bersih; smoke lulus. `security-auditor`: satu tombol salah tersembunyi (metadata media, server memakai
`canWriteAny`) — diperbaiki (`module="any"`). Portal produsen tidak terdampak.
Pengaturan Toko (dijaga `canManageUsers`) kini memakai `CanSave module="manage"` — SUDAH diperbaiki. Dependensi: lihat § 15.

## 15. Pembaruan library (2026-12-25, diminta user)
`bun audit` 56 → 9. Dinaikkan: next 15.5.31 (celah RCE pemroses gambar), better-auth 1.6.35, nodemailer 10.6, happy-dom 21,
fast-xml-parser 5.12, sanitize-html 2.19, sharp 0.35.6, plus `overrides` untuk dependensi turunan di `package.json` root.
Impor WordPress: `happy-dom` kini tidak mengeksekusi skrip / memuat sumber luar.
**Sisa 9:** `better-auth` <1.7.7 (termasuk 1 "critical") — semuanya butuh plugin OAuth/magic link/device/phone yang TIDAK dipakai;
`esbuild` hanya alat dev. Naik ke better-auth 1.7 = pekerjaan tersendiri (uji login penuh). WAJIB ditinjau ulang bila kelak
menambah plugin auth.
Diuji: type-check, build, login/sesi, halaman utama, urai WXR → Tiptap, kirim email (SMTP palsu), sharp, smoke scripts.
9 smoke script gagal SAMA seperti sebelum pembaruan (cron-auth, labels, producer-*, voucher-owner) — belum diperiksa sebabnya.
VPS butuh Node ≥ 20.

## 16. Undangan pengurus tertunda saat email anggota berubah (2026-12-25)

**Masalah:** `tenant_invites.email` adalah salinan saat undangan dibuat. Bila email kontak anggota diganti, link sudah
terkirim ke alamat lama, anggota tidak menerimanya, dan daftar tetap menampilkan email lama. Bukan celah akses:
penerimaan tetap hanya oleh akun anggota itu.

**Desain:** dihitung saat halaman Pengguna dibuka (tidak mengait semua jalur ubah email, tanpa migration):
undangan tertunda yang emailnya beda dari kontak sekarang diberi peringatan + tombol **Kirim ulang**. Kirim ulang =
token baru (link lama mati), berlaku 7 hari lagi, email ke alamat sekarang bila ada; peran sama.

| Aksi | Siapa | Syarat di server |
|---|---|---|
| `resendInviteAction` | `canManageMembership` | undangan milik tenant ini, belum diterima, anggota masih memenuhi syarat pengurus dan belum punya akses |

**Tidak dikerjakan:** kirim otomatis, pemberitahuan ke alamat lama, perubahan undangan yang sudah diterima.
**Uji:** `scripts/smoke-invite-resend.ts` (DB lokal).

### Audit Keamanan (§ 16)
`security-auditor`: 0 Critical/High/Medium, 2 Low — keduanya DIPERBAIKI: (1) data kontak di daftar undangan kini hanya
untuk yang masih anggota tenant (join `tenant_memberships`); (2) kirim ulang memperbarui baris undangan yang diklik,
bukan baris pertama milik anggota. Uji: smoke-invite-resend, permissions, member-access, member-change, can-save;
type-check + build. Belum diuji di browser.

## 17. DITUNDA: verifikasi nomor HP pendaftar mandiri (dicatat 2026-12-25)
User menunda karena masih ada rencana lanjutan — **tanyakan rencana itu dulu sebelum mengerjakan**.
Usulan awal (belum disetujui): pendaftar mandiri memasukkan OTP yang dikirim lewat WA tenant ke nomornya; bila WA tenant
tidak aktif, OTP ke email (mengikuti § 12.2). Catatan: jalur email hanya membuktikan email, bukan nomor HP.
Saat ini OTP hanya dipakai untuk klaim akun anggota yang sudah ada.

## Form admin = form /akun (2026-12-27)

Tambah dan Edit Anggota memakai `LengkapiForm` (`akun/lengkapi/lengkapi-form.tsx`, prop `admin`); wizard lama dihapus. Kunci edit: halaman Edit lewat `EditLockGate`; anggota baru mengambil kunci di `LengkapiForm` segera setelah dibuat. Tanpa migration.
