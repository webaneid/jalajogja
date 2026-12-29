# Arsitektur Modul Pengurus

Sumber acuan modul Pengurus. Isi = **keadaan kode per 2026-12-29** (dicek dengan membaca kode, belum uji browser).
**Arah upgrade (disetujui 2026-12-29):** periode kepengurusan menentukan akses dashboard —
`docs/rencana-pengurus-periode.md`, ADR-0009. Dokumen ini diperbarui tiap tahap selesai.

Undangan dan syarat pengurus: rincian keputusan di `docs/arsitektur-anggota-upgrade.md` § 7.5–7.9.

## 1. Halaman

| Rute | Isi | Cek izin di halaman |
|---|---|---|
| `/app/{slug}/pengurus` | daftar per divisi, jumlah aktif/non-aktif | baca `pengurus` |
| `/app/{slug}/pengurus/new` | tambah pengurus + opsi akses dashboard | edit `pengurus` |
| `/app/{slug}/pengurus/[id]/edit` | ubah, non-aktifkan, hapus | baca `pengurus` |
| `/app/{slug}/divisi` | CRUD divisi/bidang (rute sejajar, bukan di bawah `pengurus`) | baca `pengurus` |
| `/app/{slug}/pengurus/pengaturan` | lama masa kepengurusan (`settings`: `officer_term_years`) | `canManageMembership` |
| `/app/{slug}/pengurus/pengaturan/role` | Role Kustom (dulu `/settings/roles`) | `canManageUsers` |

Tidak ada halaman publik struktur pengurus.

## Periode kepengurusan (2026-12-29, migration 0123)

`officer_terms` (Akan Datang → Aktif → Arsip, maksimal satu Aktif). Divisi dan pengurus menempel ke periode; peran dashboard
disimpan per penugasan (`officers.access_role`) dan di periode aktif disalin ke `users.role`. Logika:
`lib/officer-term.server.ts`; halaman `/app/{slug}/pengurus/periode`. Pembaca "pengurus sekarang" **wajib** memakai
`currentOfficer()`; riwayat surat memakai `officerChoices()`. Tahap dan keputusan: `docs/rencana-pengurus-periode.md`.

## Staf dan penegakan akses (2026-12-29)

Staf non-anggota di `officer_staff` (migration 0124, ADR-0010), halaman `/app/{slug}/pengurus/staf`. **Semua pintu
dashboard wajib memakai `hasDashboardAccess()`** (`lib/dashboard-access.server.ts`) — jangan memutuskan akses hanya
dari adanya baris `users`.

## 2. Data (schema tenant)

- `divisions`: `name, code, description, parent_id, sort_order, is_active`.
- `officers`: `member_id` (→ `public.members`), `division_id`, `position` (teks bebas), `period_start`, `period_end`,
  `is_active`, `can_sign`, `sort_order`, `user_id` (→ `users`).

Masa jabatan melekat pada tiap baris pengurus; **tidak ada entitas "periode kepengurusan"**.
`parent_id` ada di database, tetapi **belum ada isian induk di layar**; daftar divisi datar.

## 3. Aturan

- Syarat jadi pengurus: forum = punya nomor anggota forum di tenant itu; tipe lain = punya nomor IKPM
  (`lib/officer-eligibility.server.ts`).
- Akses dashboard (opsional, owner/ketua/sekretaris): anggota yang sudah punya akun langsung diberi peran; yang belum
  mendapat undangan 7 hari dan harus mengklaim akunnya dulu. Admin tidak pernah mengisi password.
- Ubah data: `canEdit(pengurus)`; hapus: `canDelete(pengurus)`.
- Pengurus yang sudah punya slot tanda tangan tidak bisa dihapus; divisi berisi pengurus tidak bisa dihapus.
- `is_active` = muncul di pilihan "Yang Mengeluarkan"; `can_sign` + `is_active` = boleh tanda tangan.

## 4. Siapa yang memakai data pengurus

Surat (penanda tangan, penerbit, kode divisi di nomor surat, verifikasi), Notifikasi PJ (target pengurus/divisi),
Laporan Tahunan (susunan pengurus), Pengumuman (label divisi penulis, lewat `user_id`), undangan (mengisi `user_id`).
Event, Donasi, dan Mitra punya kolom FK ke `officers`.

## 5. Yang sengaja belum ada

- **Masa jabatan berakhir tidak berakibat apa pun**: `period_end` hanya ditampilkan. Pengurus tetap aktif, tetap bisa
  tanda tangan, dan akses dashboard tidak dicabut. Akses dicabut manual di Pengaturan → Pengguna.
- Riwayat kepengurusan per periode, serah terima, hierarki divisi, daftar jabatan baku.

## 6. Perbaikan bug 2026-12-29 (disetujui user; tanpa migration) — SELESAI

1. Halaman edit: wajib izin baca `pengurus`; hanya data pengurus itu yang dikirim (tanpa daftar anggota, email, peran).
2. Menyimpan tidak lagi menyentuh `officers.user_id`; `userId` dihapus dari data kiriman formulir.
3. Halaman divisi: wajib izin baca `pengurus`.
4. `createOfficerAction` dihapus; server menolak tanggal akhir yang lebih awal dari tanggal mulai.

### Audit Keamanan (`security-auditor`, 2026-12-29): 0 Critical, 0 High, 2 Medium, 6 Low

Diperbaiki: halaman Tambah ikut mengirim email anggota (kini hanya untuk yang boleh memberi akses); tambah pengurus
menautkan akun dashboard yang sudah ada; format tanggal dipaksa.

## 7. Terbuka

- **Medium, perlu keputusan:** bila PJ keuangan bertipe *divisi*, siapa pun berhak edit `pengurus` bisa menaruh orang
  di divisi itu (urutan terkecil) sehingga menerima tautan verifikasi pembayaran.
- Baris `user_id` yang sudah terlanjur kosong tidak dipulihkan otomatis.
- Akun dashboard dan baris pengurus disimpan tanpa transaksi; ID bukan UUID pada non-aktifkan/hapus/divisi = error 500.
- Peran "Lihat" masih melihat tombol Non-aktifkan, Tambah Divisi, dan ikon edit (server tetap menolak).

## Hak akses per divisi (2026-12-29)

Divisi berada di dalam periode (`/pengurus/periode/{id}/divisi`) dan menyimpan hak akses per modul. Peran penugasan "Ikut Divisi"
memakai `lib/division-access.server.ts`. ADR-0011, `docs/rencana-pengurus-periode.md` § 9.

## Staf (2026-12-29)

Dari anggota atau orang luar; satu orang satu akun. `lib/officer-staff.server.ts`, `docs/rencana-pengurus-periode.md` § 10.

## Cabut akses & SEO publik (2026-12-29)

Cabut akses = peran `nonaktif`, baris tidak dihapus (ADR-0012). Query yang berarti "punya akses" memakai
`activeUser()`; memberi akses memakai `grantUser()` (`lib/tenant-user.ts`). Migration 0127.
SEO susunan pengurus: satu entri per periode terbit (`susunan-pengurus:{id}`) di Pengaturan → SEO.

## Divisi juga menentukan akses Program Kerja (ADR-0013)

`officers.division_id` di periode aktif = hak melihat/mengisi program kerja divisi itu. Semua jalur yang menempatkan
orang ke divisi wajib lewat `mayPlaceInDivision` (`lib/work-program-access.server.ts`). Divisi atau periode Draf yang
sudah punya program kerja tidak bisa dihapus. Rencana: `docs/rencana-program-kerja.md`.

## Status periode dari tanggal (ADR-0015, 2026-12-30)
- Tanggal periode satu-satunya penentu; tidak ada tombol Aktifkan/Tutup. `lib/term-dates.ts` (hitungan),
  `lib/officer-term.server.ts` `syncTerms` (selaraskan + terapkan peran/undangan), `lib/term-sync.server.ts`
  `ensureTerms` (dipanggil saat akses dan oleh cron PJ). Kode baru yang membaca status periode: panggil
  `ensureTerms` atau saring juga dengan `termInDates`/`officerInDates` (`lib/officer-dates.ts`).
- Arsip tetap bisa dilengkapi owner/ketua/sekretaris dan tidak memberi akses.

## Pengurus lama & sejarah ketua (2026-12-30, migration 0132)
- `officer_history`: nama saja, hanya untuk dokumentasi — jangan pernah dipakai untuk akses, TTD, atau notifikasi.
  Operasi di `lib/officer-history.server.ts`.
- Publik: digabung di susunan pengurus; `/susunan-pengurus/sejarah` menampilkan ketua tiap periode
  (`leadersOf` di `lib/officer-history.ts`). Tahun berdiri: setting `org_founded_year`.

## Tata letak laman publik (2026-12-30)
Aturan lengkap: `rencana-pengurus-periode.md` § 14. Divisi bernomor urut sama berbagi satu baris (`lib/officer-board.ts`); "Urutan Tampil"
(`officers.sort_order`, `officer_history.sort_order`) hanya 0 = koordinator dan 1, dijaga di server.
Data lama bernilai 0 tampil sebagai koordinator sampai diubah.
