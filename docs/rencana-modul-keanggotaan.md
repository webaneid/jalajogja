# Rencana: Modul Keanggotaan jadi satu kesatuan

Status: **SELESAI KODE** (2026-12-29), belum di-push/deploy.

## Tujuan
Semua urusan keanggotaan berada di `/app/{slug}/members`: data, pending, sinergi, ekosistem, pengaturan.
Kelak modul ini bisa diaktifkan/dimatikan (dijual) sebagai satu kesatuan.

## Kondisi sekarang
| Hal | Lokasi sekarang |
|---|---|
| Dashboard, Data Anggota, Pending, Program Sinergi | menu **Anggota** (`/members/*`) |
| Ringkasan Sinergi, Pengaturan direktori, Taksonomi Usaha | menu **Ekosistem** (`/ekosistem/*`) |
| Pendaftaran forum + grup WhatsApp | **Pengaturan** (`/settings/keanggotaan`) |
| Akun publik | menu **Akun** (`/accounts`, izin modul `anggota`) |
| PJ notifikasi | `/settings/notifications` (satu form lintas modul) |

Ada dua hal bernama "Sinergi" di dua menu berbeda.

## Susunan baru (menu kiri modul Anggota)
| Menu | Rute | Asal |
|---|---|---|
| Dashboard | `/members/dashboard` | tetap |
| Data Anggota (tambah, detail, impor) | `/members` | tetap |
| Pending | `/members/pending` | tetap |
| Sinergi — tab Ringkasan, Program | `/members/sinergi`, `/members/sinergi/program` | `/ekosistem/sinergi`, `/members/program` |
| Pengaturan — tab Pendaftaran, Direktori, Taksonomi Usaha | `/members/pengaturan`, `…/direktori`, `…/taksonomi` | `/settings/keanggotaan`, `/ekosistem/pengaturan`, `/ekosistem/taksonomi` |

- Sidebar utama: menu **Ekosistem** hilang.
- "Pendaftaran" berisi syarat/iuran/nomor anggota (khusus forum) dan tautan grup WhatsApp (semua tipe).
- PJ notifikasi **tetap** di Pengaturan umum.

## Aturan
- Pindah tempat saja: tanpa migration, tanpa perubahan data, halaman publik dan `/akun` tidak berubah.
- Alamat lama dialihkan ke alamat baru (bookmark tidak putus).
- Izin **menyimpan** semua pengaturan modul: `canManageMembership` (owner, ketua, sekretaris). Direktori dan
  taksonomi sebelumnya hanya owner/ketua. Kelola pengguna/peran di Pengaturan umum tidak berubah.
- Izin **melihat**: semua halaman modul memakai `hasReadAccess(anggota)`. Perubahan kecil: peran tanpa akses
  anggota (mis. bendahara) tidak lagi bisa membuka halaman pengaturan direktori/pendaftaran.

## Di luar lingkup (tahap berikutnya)
- Saklar modul per paket/tenant.
- Menghapus kekhususan IKPM.
- Penggabungan isi/desain halaman (form tetap komponen yang sama).

## Tahap
1. Pindahkan halaman + server action ke bawah `members/`, submenu baru (termasuk tampilan HP).
2. Pengalihan alamat lama, perbarui tautan internal dan `revalidatePath`.
3. Rapikan sidebar utama.
4. `type-check`, `build`, security review (halaman/izin berpindah), uji browser, perbarui dokumen.

## Keputusan user (2026-12-29)
1. **Akun** bukan bagian modul Anggota; tetap menu sendiri dan kelak jadi bawaan yang selalu ada.
2. **Pengurus** modul tersendiri, dikembangkan setelah ini.
3. Peran inti: owner/super admin, ketua (memantau), sekretaris (keanggotaan + surat), bendahara (keuangan).
   Untuk sekarang owner, ketua, sekretaris disetarakan; eksekutor biasanya sekretaris dan super admin.

## Audit Keamanan
2026-12-29, `security-auditor`: 0 Critical, 0 High, 0 Medium, 2 Low.
- Low (terbuka): peran kustom dengan izin anggota edit/full melihat tombol Simpan di Pengaturan, tetapi server menolak.
- Low (sudah ada sebelumnya, terbuka): input `saveEkosistemModules/Labels/TaxonomyOverridesAction` tidak divalidasi bentuknya.

## Uji
Browser lokal (tenant forcreator): alamat lama taksonomi, keanggotaan, dan program teralih; halaman Sinergi dan Pengaturan tampil.
Belum diuji: menyimpan form, tampilan HP, `/admin/*` di custom domain, akun sekretaris.

## Tahap 2 — Grafik tren di dashboard (2026-12-29)
- Dashboard Anggota: grafik **Kenaikan Anggota** (total kumulatif + anggota baru), pilihan **Tahunan** / **Bulanan**.
  **Dasar = nomor induk** (keputusan user): forum memakai `membership_number`, cabang/marhalah `members.member_number`;
  pemegang nomor dihitung anggota resmi, sudah maupun belum klaim akun. Tahun dibaca dari nomor; bulan dari nomor
  (format Bulan-Tahun) atau tanggal masuk bila tahunnya sama. Forum tanpa penomoran: dihitung dari tanggal masuk.
- Dashboard umum: **Tren Pemasukan vs Pengeluaran** diganti dari 30 hari harian menjadi **Bulanan** (12 bulan) /
  **Tahunan**. Sumber data tidak berubah. Grafik portal produsen tidak berubah.
- Bulan/tahun dihitung dengan zona Asia/Jakarta. Tanpa migration.

Tahap 2: type-check + build lolos; hanya kueri baca tersaring per tenant (tanpa action/route/izin baru). Browser: kedua grafik tampil, pilihan Tahunan dashboard anggota dicoba. Belum: tampilan HP, data produksi.

## Tahap 3 — Rangkuman data anggota di Dashboard Anggota (2026-12-29)
Di bawah grafik kenaikan: **peta sebaran** (komponen Statistik publik), lalu rangkuman isian anggota:
wilayah (provinsi, kabupaten/kota), status domisili, IKPM Cabang, angkatan, gender, wali santri, profesi,
usaha (omzet, sektor, bidang, kategori, legalitas, karyawan), pesantren, profesional.
- **Omzet hanya di admin** (perlu izin baca anggota); tidak pernah ke halaman publik. Hanya agregat.
- Cakupan sama dengan Statistik publik (keanggotaan `active` + `inactive`); "Belum diisi" ditampilkan.
- Istilah Sektor/Bidang/Kategori dan modul Usaha/Pesantren/Profesional mengikuti pengaturan tenant.
- Hanya kueri baca tersaring `tenant_id`; tanpa migration, action, atau route baru.

Tahap 3 selesai: type-check + build lolos; dicek di browser lokal. Keamanan (ditinjau sendiri): kueri baca tersaring `tenant_id`, SQL terparameter, hanya agregat, halaman dijaga `hasReadAccess(anggota)`. Belum: tampilan HP, data produksi.

## Tahap 4 — Export Anggota XLSX (2026-12-29)
- Halaman `/members/export`, tombol di Data Anggota. Hanya **owner, ketua, sekretaris** (`canManageMembership`).
- Kolom **dipilih dengan centang**; NIK, tanggal lahir, dan omzet tidak tercentang dari awal. Kelompok Usaha/
  Pesantren/Profesional hanya ada bila modulnya aktif (dicek juga di server).
- Sheet "Anggota" satu baris per orang; Pendidikan, Usaha, Pesantren, Profesional di sheet sendiri (bernomor sama).
- Cakupan: keanggotaan tenant ini, tanpa pendaftar pending.
- **Pernyataan tanggung jawab** wajib dicentang tiap export. Dicatat di `public.member_export_logs` (siapa, kapan,
  kolom, jumlah baris, versi pernyataan, IP) **sebelum** file dikirim; gagal mencatat = tidak ada file. Migration **0122**.
- `POST /api/members/export`: cek Origin, izin, daftar putih kolom, batas 10 export/jam per pengguna.
- Uji: `apps/web/scripts/smoke-member-export.ts` (DB lokal). Audit `security-auditor` sebelum commit.

### Audit Keamanan tahap 4 (`security-auditor`, 2026-12-29): 0 Critical, 0 High, 1 Medium, 4 Low
- Diperbaiki: sel > 32.767 karakter menggagalkan export (dipotong); status forum ditangguhkan/ditolak tertulis
  "Aktif"; jejak export ikut terhapus bersama tenant (FK dilepas, `tenant_slug` disimpan).
- Terbuka: tenant **pusat** mengekspor semua anggota platform, termasuk pendaftar pending di cabang (perlu keputusan);
  nama berawalan `=` aman di XLSX, baru berisiko bila disimpan ulang sebagai CSV.
- Cek di VPS: Nginx meneruskan `Host` asli (kalau tidak, export ditolak 403); file tenant besar belum diukur waktunya.
