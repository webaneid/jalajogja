# Rencana: Periode Kepengurusan dan Akses Dashboard

Status: **disetujui user 2026-12-29, dikerjakan bertahap.** Keputusan inti: `docs/decisions/adr-0009-akses-dashboard-dari-periode-kepengurusan.md`. Keadaan sekarang: `docs/arsitektur-pengurus.md`.

## 1. Keputusan user

- Masa aktif melekat di **kepengurusan**, bukan diatur per orang.
- Urutan: (1) Pengaturan Pengurus, (2) Role Kustom pindah ke sana, (3) periode kepengurusan.
- Divisi dan daftar pengurus menempel ke periode (periode berikutnya boleh berbeda).
- Periode berakhir: **akses dashboard dicabut, data tetap ada**.
- Admin/staf (mis. office boy) juga dimasukkan lewat kepengurusan, dan bisa diberhentikan atau diganti kapan saja.
- Yang dinonaktifkan kehilangan akses ke dashboard, termasuk ke data yang dulu ia buat.
- **Peran bisa berbeda tiap periode** (periode ini admin website, berikutnya ketua).

## 2. Aturan akses

Boleh masuk dashboard bila **owner**, atau ketiganya terpenuhi:
1. punya peran dashboard (baris `users`, seperti sekarang);
2. tercatat di periode berstatus **Aktif** yang tanggalnya mencakup hari ini;
3. minimal satu jabatannya di periode itu **aktif**.

- Dihitung saat tiap permintaan (bukan cron, bukan menghapus akun): pencabutan berlaku seketika, dan
  perpanjangan/pengaktifan kembali memulihkan akses.
- Owner dikecualikan supaya tenant tidak terkunci.
- Tidak ada yang bisa menonaktifkan dirinya sendiri.
- Akun tetap anggota: login website dan `/akun` tidak terpengaruh.
- Tanda tangan surat lama tetap sah. Yang tidak aktif tidak bisa menandatangani, termasuk lewat tautan yang sudah terkirim.

## 3. Peran per periode

Peran dashboard (`access_role`, `custom_role_id`) disimpan di penugasan (`officers`), bukan permanen di akun.
Satu orang satu peran per periode: bila punya beberapa jabatan, mengubah peran berlaku untuk semuanya.
Baris periode lama menyimpan peran waktu itu sebagai riwayat. Owner tetap di `users`.

## 4. Tahapan (tiap tahap: type-check, build, uji, audit, dokumen, commit; push hanya bila diminta)

| Tahap | Isi | Status |
|---|---|---|
| 1 | Pengurus → Pengaturan: lama masa kepengurusan | dikerjakan |
| 2 | Role Kustom pindah ke Pengurus → Pengaturan | selesai (lokal) |
| 3 | Periode: tabel `officer_terms`, `term_id` pada divisi & pengurus, peran per penugasan, salin divisi, Ganti pengurus, pembaca (Surat, PJ, Laporan, Pengumuman) | belum |
| 4 | Jenis "Staf" (bukan alumni) + jalur akunnya | belum; butuh ADR (mengubah "pengurus wajib anggota") |
| 5 | Penegakan akses § 2 + daftar terdampak + peringatan 30 hari | belum |

**Tahap 1 — rinci.** Halaman `/app/{slug}/pengurus/pengaturan`: satu isian "lama masa kepengurusan" 1–10 tahun.
Disimpan di `settings` (group `general`, key `officer_term_years`), tanpa migration. Lihat & simpan:
`canManageMembership`. Belum memengaruhi apa pun sampai tahap 3 (status periode ada di tahap 3).

**Tahap 2 — rinci.** `/app/{slug}/pengurus/pengaturan/role` menggantikan `/settings/roles` (alamat lama dan bentuk
`/admin/...` dialihkan). Izin tidak berubah: `canManageUsers` (owner, ketua). Data dan action tidak berubah.

**Tahap 3.** Data yang ada masuk "Periode pertama" (Aktif); tidak ada yang dihapus. Tanggal selesai periode baru terisi
dari pengaturan; maksimal satu periode Aktif; status Draf / Aktif / Selesai.

**Tahap 5.** Satu fungsi, dipakai `getTenantAccess()` dan semua tempat lain yang membaca `users` (surat, portal
verifikasi PJ, undangan, akun, notifikasi). Berlaku setelah owner melihat daftar terdampak dan mengaktifkannya.

## 5. Yang boleh mengelola periode

Owner, ketua, sekretaris. Owner tidak bisa diberhentikan; tidak ada yang bisa memberhentikan dirinya sendiri.

## 6. Masih terbuka

1. Halaman Pengguna (`/settings/users`) ikut pindah ke Pengurus? (belum dijawab tegas; tidak dipindah dulu)
2. PJ keuangan bertipe divisi (temuan audit 2026-12-29).

## 7. Audit Keamanan

- Tahap 1–2 (2026-12-29): `security-auditor` 0 temuan. Cek: type-check, build, `smoke-officer-term-setting.ts` lolos;
  browser (owner): simpan lama masa, alamat lama `/settings/roles` dialihkan. Belum diuji: akun tanpa hak, custom domain.
