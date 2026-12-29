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
3. minimal satu jabatannya di periode itu **aktif** dan **punya peran** di periode itu.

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
| 1 | Pengurus → Pengaturan: lama masa kepengurusan | selesai (lokal) |
| 2 | Role Kustom pindah ke Pengurus → Pengaturan | selesai (lokal) |
| 3 | Periode: tabel `officer_terms`, `term_id` pada divisi & pengurus, peran per penugasan, salin divisi, Ganti pengurus, pembaca (Surat, PJ, Laporan, Pengumuman) | selesai (lokal; wajib migration 0123) |
| 4 | Jenis "Staf" (bukan alumni) + jalur akunnya | selesai (lokal; wajib migration 0124) |
| 5 | Penegakan akses § 2 + daftar terdampak + peringatan 30 hari | selesai (lokal; menyala hanya bila owner mengaktifkan) |

**Tahap 1 — rinci.** Halaman `/app/{slug}/pengurus/pengaturan`: satu isian "lama masa kepengurusan" 1–10 tahun.
Disimpan di `settings` (group `general`, key `officer_term_years`), tanpa migration. Lihat & simpan:
`canManageMembership`. Belum memengaruhi apa pun sampai tahap 3 (status periode ada di tahap 3).

**Tahap 2 — rinci.** `/app/{slug}/pengurus/pengaturan/role` menggantikan `/settings/roles` (alamat lama dan bentuk
`/admin/...` dialihkan). Izin tidak berubah: `canManageUsers` (owner, ketua). Data dan action tidak berubah.

**Tahap 3 — rinci.** Migration 0123 (semua schema tenant, hanya menambah, aman diulang; **wajib sebelum kode**):
tabel `officer_terms` (nama, mulai, selesai boleh kosong, status `draft|active|closed`, maksimal satu `active`);
`divisions.term_id`; `officers.term_id`, `access_role`, `custom_role_id`. Data lama → "Periode pertama" (Aktif).

- Kelola periode (buat, salin divisi, ubah, aktifkan, tutup, hapus draf): `canManageMembership`.
- Periode **Selesai** hanya bisa dibaca (riwayat tidak diubah). Draf boleh dihapus beserta isinya.
- Peran diisi per penugasan; di periode aktif langsung disalin ke `users.role` (dipakai seluruh aplikasi). Saat periode
  diaktifkan: akun yang ada diperbarui, yang punya akun diberi akses, yang belum diundang. Owner dan **diri sendiri**
  tidak pernah diubah (mencegah menaikkan peran sendiri).
- Menonaktifkan/menghapus pengurus yang punya akses dashboard: `canManageMembership`, bukan diri sendiri.
- **Ganti pengurus:** penugasan lama ditutup per hari ini, yang baru mengisi jabatan yang sama.
- Surat (pilihan & tanda tangan), Notifikasi PJ, label divisi Pengumuman hanya membaca **periode aktif**. Surat lama
  tetap menampilkan penanda tangannya. Target PJ dipindahkan ke periode baru (orang/nama divisi yang sama).
- Laporan Tahunan memakai periode yang menimpa tahun laporan.

**Tahap 4 — rinci** (ADR-0010). Migration 0124 (**wajib sebelum kode**): tabel `officer_staff` (periode, nama, email,
HP, jabatan, peran, aktif, akun, token undangan). Halaman `/app/{slug}/pengurus/staf` (hanya `canManageMembership`):
tambah, aktif/nonaktif, hapus, kirim ulang undangan, per periode. Di periode Aktif undangan dikirim saat ditambah; di
Draf saat periode diaktifkan. Penerimaan di `/{slug}/invite/staf`: akun baru dibuat dengan password pilihan staf, atau
login bila email sudah punya akun. Ditolak bila email milik anggota cabang (pakai jalur Pengurus) atau sudah punya akses.

**Tahap 5.** Satu fungsi, dipakai `getTenantAccess()` dan semua tempat lain yang membaca `users` (surat, portal
verifikasi PJ, undangan, akun, notifikasi). Berlaku setelah owner melihat daftar terdampak dan mengaktifkannya.

**Tahap 5 — rinci** (tanpa migration). `lib/dashboard-access.server.ts`: setting `access_enforcement` (group
`general`), tombol di Pengurus → Pengaturan (hanya owner, dengan daftar terdampak). Anggota: mati = perilaku lama.
Staf: selalu mengikuti periode. Tautan verifikasi PJ memeriksa ulang penerimanya. Peringatan di dashboard 30 hari
sebelum periode aktif berakhir. Tanda tangan surat dan penerima PJ mengikuti **status** periode (bukan tanggalnya):
untuk mencabutnya, tutup periode atau nonaktifkan jabatan.

## 5. Yang boleh mengelola periode

Owner, ketua, sekretaris. Owner tidak bisa diberhentikan; tidak ada yang bisa memberhentikan dirinya sendiri.

## 6. Masih terbuka

1. Halaman Pengguna (`/settings/users`) ikut pindah ke Pengurus? (belum dijawab tegas; tidak dipindah dulu)
2. ~~PJ bertipe divisi bisa diisi pengurus level Edit~~ ditutup 2026-12-29 (§ 9). Catatan audit (Low, belum dikerjakan):
   target PJ bertipe orang bisa dinonaktifkan level Edit; tautan mengikuti nomor/email di data anggota.
3. Server belum memvalidasi penanda tangan yang dipasang di surat (periode/aktif/boleh tanda tangan). Tanda tangannya
   sendiri tetap ditolak bila tidak berhak. Sudah ada sebelumnya.
4. Sekretaris kini bisa mengubah/mencabut peran ketua lewat halaman pengurus (mengikuti keputusan "tiga serangkai").

## 7. Audit Keamanan

- Tahap 1–2 (2026-12-29): `security-auditor` 0 temuan. Cek: type-check, build, `smoke-officer-term-setting.ts` lolos;
  browser (owner): simpan lama masa, alamat lama `/settings/roles` dialihkan. Belum diuji: akun tanpa hak, custom domain.
- Tahap 3 (2026-12-29): `security-auditor` 0 Critical, 1 High, 3 Medium, 6 Low.
  Diperbaiki: **High** jalur "tambahkan akun yang sudah ada" menerima peran `owner`; pencabutan akses kini juga
  menghapus rencana peran di Draf; syarat pengurus diperiksa ulang saat akses diberikan; pengurus nonaktif ditolak;
  jabatan owner hanya diubah statusnya oleh owner; peran rencana tidak tertimpa; cabut undangan membersihkan peran; induk
  divisi satu periode; aktivasi memastikan status Draf dalam transaksi; surat yang sudah ditandatangani tetap bisa dibuka.
  Tidak diubah: § 6 nomor 2–3.
  Cek: type-check, build, `smoke-officer-term.ts` 21 lolos; browser (owner, lokal): buat draf salin divisi, hapus draf,
  panel peran di halaman edit. **Belum diuji:** aktivasi/tutup periode di browser, ganti pengurus di browser, akun tanpa
  hak, tanda tangan lewat tautan publik.
- Sebelum deploy: cek tenant ber-owner ganda (dampak temuan High). Sesudah deploy: pastikan tidak ada pengurus/divisi
  dengan `term_id` kosong (dibuat di sela migration dan restart).
- Tahap 4 (2026-12-29): `security-auditor` 0 Critical, 2 High, 3 Medium, 4 Low.
  Diperbaiki: **High** token undangan bisa dibaca admin lewat SMTP tenant (kini hanya email + alamat platform);
  **High** pencabutan menghapus akun dan gagal bila akun sudah membuat data (kini dihitung dari baris staf tiap
  permintaan); staf periode baru yang tak tertaut; rencana Draf menghidupkan lagi akses; akun staf yang jadi pengurus
  kini diberi `member_id`; email kontak anggota dikenali; batas kirim ulang.
  Terbuka (butuh keputusan): sekretaris bisa membuat staf berperan ketua; email yang lebih dulu didaftarkan orang lain
  harus di-reset pemiliknya sebelum menerima undangan.
  Cek: type-check, `smoke-officer-term.ts` lolos; browser: halaman Staf dan undangan tak berlaku. **Belum diuji:**
  pengiriman email undangan sungguhan, alur terima undangan di browser, custom domain.
- Tahap 5 (2026-12-29): `security-auditor` 0 Critical, 2 High, 4 Medium, 2 Low.
  Diperbaiki: **High** peran periode lama terbawa ke periode baru (kini peran penugasan wajib ada); **High** tautan
  verifikasi PJ tidak memeriksa ulang penerima; staf bisa lepas dari periode dengan menghapus baris; staf manajer bisa
  menaikkan perannya sendiri atau menonaktifkan diri; level Edit menyiapkan perannya di Draf; undangan tertunda kini
  dibatalkan saat diberhentikan. Tidak diubah: tanggal periode tidak memengaruhi tanda tangan (lihat tahap 5 rinci).
  Cek: type-check, build, `smoke-officer-term.ts` 45 lolos; browser: halaman Pengaturan (akun ketua: tombol tidak
  muncul). **Belum diuji di browser:** menyalakan penegakan sebagai owner, pengguna terblokir, peringatan 30 hari.

## 8. Laman publik Susunan Pengurus (diminta user 2026-12-29)

`/{slug}/susunan-pengurus/{masa}` mis. `2024-2029` (tanpa tanggal selesai: `2024`; tahun sama: `-2`). Alamat tanpa masa
menampilkan periode aktif dengan kanonik ke alamat masanya. (`/{slug}/pengurus` dipakai pengalihan dashboard.) Tanpa migration.
- Pilihan periode: Aktif dan Selesai (Draf tidak tampil).
- Kartu kotak: foto 1:1 penuh di atas, di bawahnya nama, lalu jabatan. Hanya pengurus aktif; staf tidak tampil. Tanpa data kontak.
- **Satu baris per angka Urutan Tampil** (0 paling atas), 5 kartu per baris, selalu rata tengah; kelebihan turun ke
  bawahnya dan tetap di tengah. HP/tablet: 2 per baris.
- Sitemap: satu alamat per masa jabatan yang punya pengurus. Menu website: bisa dipilih di pemilih tautan.

Audit (2026-12-29, `security-auditor`): 0 Critical/High/Medium, 1 Low — anggota yang sudah dikeluarkan masih tampil;
diperbaiki untuk periode aktif (periode selesai tetap apa adanya sebagai riwayat). Filter sitemap disamakan.
Cek: type-check, build; build produksi lokal: alamat per masa 200, masa tak dikenal 404, satu `<h1>`, susunan baris
di layar lebar dengan data uji (sudah dihapus). **Belum diuji:** tampilan HP, pindah periode lewat pilihan (baru satu
periode), custom domain.

## 9. Hak akses per divisi (disetujui user 2026-12-29, ADR-0011)

- Menu **Divisi pindah ke dalam periode** (Periode → Divisi). Alamat lama `/app/{slug}/divisi` dialihkan.
- Tiap divisi punya **hak akses per modul**; diatur **owner/ketua**. Sekretaris membuat divisi dan mengisi orangnya.
- Peran penugasan baru **"Ikut Divisi"**: akses dashboard = hak akses divisi orang itu di periode aktif, dihitung tiap
  permintaan. Dua divisi → per modul diambil yang paling tinggi. Divisi nonaktif tidak dihitung.
- Tidak otomatis: tiap orang tetap dicentang "beri akses".
- Ketua/Sekretaris/Bendahara tetap peran bawaan. **Role Kustom = untuk staf**; pengurus yang sudah memakainya dibiarkan
  sampai periodenya selesai.
- Menyalin periode menyalin juga hak akses divisinya.
- Penjaga: memindahkan/menambah jabatan orang ber-akses "Ikut Divisi", atau mengaktifkan divisi ber-hak akses, hanya oleh
  yang berhak (bukan level Edit, bukan diri sendiri) — supaya tidak bisa menaikkan hak sendiri.
- Migration **0125** (wajib sebelum kode): `divisions.permissions`, nilai peran `divisi`.

Audit (2026-12-29): 0 Critical/High, 3 Medium, 2 Low. Diperbaiki: undangan "divisi" tak bisa diterima; mengisi/mengaktifkan
divisi ber-hak akses oleh level Edit; ID sendiri berhuruf besar lolos larangan ubah peran sendiri. Celah lama (level Edit
bisa menjadi penerima tautan PJ) **ditutup** atas permintaan user: susunan divisi penanggung jawab (juga yang bernama sama
di periode lain) hanya diubah owner/ketua/sekretaris — `lib/pj-guard.server.ts`.
Audit penjaga ini: 1 High (ID divisi berhuruf besar lolos) — diperbaiki, ID hanya diterima dalam bentuk baku. **Diterima:** sekretaris menyalin periode ikut menyalin hak divisi; akun
"divisi" tanpa hak tetap bisa membuka dashboard kosong selama penegakan mati.
Cek: type-check, build, `smoke-division-access.ts` 19 ok, `smoke-officer-term.ts`; browser: halaman Divisi + simpan hak.
**Belum diuji di browser:** masuk sebagai akun "Ikut Divisi", terima undangannya, aktivasi periode.

## 10. Staf dari anggota + satu orang satu akun (disetujui user 2026-12-29)

- Tambah staf: **Dari anggota** (disarankan; semua anggota organisasi ini, termasuk yang belum punya nomor) atau **Orang
  luar** (form nama/email). Untuk anggota, nama dan email diambil server dari data anggota.
- Anggota yang sudah punya akun langsung mendapat akses (periode aktif); yang belum dikirimi undangan.
- Sebelum akun baru dibuat, email dicari di **seluruh anggota IKPM**: ketemu satu → akun disambungkan ke data anggota itu
  (atau wajib login dengan akunnya bila sudah punya). Dipakai lebih dari satu anggota, atau anggota itu pengurus di tempat
  lain dan belum punya akun → undangan ditolak (aturan klaim yang sudah ada). Pengundang tidak diberi tahu data tenant lain.
- Staf yang sudah jadi pengurus di periode itu ditolak; pengurus selalu menang atas staf. Pencabutan staf tidak menyentuh
  login anggota. Menjadi staf tidak menambah keanggotaan.
- Batas: email berbeda dari data anggota → tidak dikenali.
- Migration **0126** (wajib sebelum kode): `officer_staff.member_id`.
- Akun yang baru muncul sesudah staf ditambahkan tidak otomatis diberi akses saat aktivasi: dikirimi undangan.

Audit (2026-12-29): 0 Critical, 1 High, 3 Medium, 2 Low. Diperbaiki: akun orang lain bisa memakai identitas anggota
(email kontak sama); email bersama lewat "Dari anggota"; akses otomatis saat aktivasi; pencabutan/duplikat hanya per email;
email login yang tercatat (kini email kontak diutamakan); keanggotaan dicek ulang, token diklaim sebelum menyambung.
**Terbuka:** mengeluarkan anggota dari organisasi tidak menonaktifkan baris stafnya (sama seperti pengurus); staf yang
belum menerima undangan tidak dilindungi dari aturan klaim akun admin.

## 11. Cabut akses tanpa menghapus, SEO susunan pengurus (2026-12-29)

Permintaan user (5 poin). Hasil cek:
1. Syarat pengurus = punya nomor induk, klaim tidak wajib; login wajib klaim → **sudah begitu** (tidak diubah).
2. Staf tidak tampil di susunan pengurus publik → **sudah begitu**.
4. Susunan Pengurus di pemilih tautan menu → **sudah ada** (grup Direktori).
3. SEO: tiap periode terbit (bukan draf) jadi satu entri di Pengaturan → SEO → Halaman Statis, kunci
   `susunan-pengurus:{id periode}`. Bawaan judul & deskripsi memuat masa jabatan; override admin per periode
   (satu override untuk semua akan menghapus pembeda periode).
5. Cabut akses TIDAK lagi menghapus baris `users` (ADR-0012): peran jadi `nonaktif`, role kustom dilepas.
   Catatan yang dibuat orang itu tetap bernama; role kustomnya bisa dihapus. Berlaku untuk halaman Pengguna
   dan pergantian periode. Diberi akses lagi = baris yang sama dihidupkan. Tanpa migration.

Audit (2026-12-29): 0 Critical, 0 High, 2 Medium, 5 Low — semua diperbaiki: undang ulang tertolak; PJ yang dicabut masih
menerima digest (kini dilewati, cadangan yang menerima); undangan/baris staf ikut dimatikan saat akses dicabut; owner
pertama gagal diam-diam; undangan staf mantan pengurus tertolak; daftar terdampak & label penanda tangan.

## 12. Periode otomatis dari tanggal (ADR-0015, disetujui 2026-12-30)

1. `lib/term-dates.ts` (murni): status dari tanggal, cek tumpang tindih. `syncTerms(slug)`: menyelaraskan kolom status
   dengan tanggal; dipanggil di akses dashboard, halaman publik susunan pengurus, tanda tangan, verifikasi PJ, cron PJ.
2. Simpan periode: tanggal selesai wajib, tidak boleh bertumpuk; konfirmasi bila mengubah periode yang berlaku hari ini;
   pengurus yang tanggalnya sama dengan tanggal periode ikut bergeser.
3. Pengurus berlaku = aktif DAN hari ini dalam masa jabatannya (akses dashboard, Program Kerja, surat, PJ).
4. Arsip bisa diubah oleh Owner/Ketua/Sekretaris; periode kosong yang tidak aktif bisa dihapus.
5. Tombol "Penegakan akses" tidak diubah (keputusan user berikutnya).
6. Tanpa migration. **Sebelum deploy** periksa tanggal periode tiap tenant dan jabatan yang `period_end`-nya sudah lewat.
7. Uji: smoke periode, ujung-ke-ujung, audit keamanan.

### Audit § 12 (`security-auditor`, 2026-12-30): 0 Critical, 3 High, 5 Medium, 5 Low
- **High, diperbaiki:** menggeser tanggal arsip menghidupkan akses lama (kini hanya owner); periode berjalan
  dipindah ke masa depan menghidupkan akses staf (ditolak); tanggal jabatan diubah level Edit (kini dijaga).
- **Medium/Low, diperbaiki:** tanggal periode ikut diperiksa saat membaca jabatan; riwayat jabatan nonaktif tidak
  ikut bergeser; "Ganti pengurus" di arsip; penerima PJ; login hanya menyelaraskan tenant miliknya.
- **Terbuka:** penerapan peran/undangan tidak diulang bila terputus di tengah, dan berjalan di dalam permintaan
  pertama (bisa halaman publik); undangan lama masih bisa diterima setelah jabatan berakhir (sudah ada sebelumnya);
  cek tumpang tindih tanpa constraint database; tenant tanpa owner tidak bisa mengundang otomatis.
- **Sebelum deploy (wajib):** `SELECT name,status,start_date,end_date FROM "tenant_<slug>".officer_terms` tiap tenant —
  yang tanggalnya tidak cocok dengan statusnya akan berganti status saat pertama diakses.

## 13. Pengurus lama nama saja + "Ketua dari Masa ke Masa" (disetujui 2026-12-30)
Tujuan: periode arsip sebagai dokumen sejarah organisasi, termasuk orang yang tidak terdaftar sebagai anggota.

1. **Tabel baru `officer_history`** (migration `0132`): periode, nama, jabatan, foto (opsional), urutan. Sengaja
   terpisah dari `officers`: tidak ada jalur akses, tanda tangan, atau notifikasi yang membacanya.
2. Diisi di halaman Pengurus pada **periode arsip** oleh owner/ketua/sekretaris. Entri yang sudah ada tetap bisa
   diubah/dihapus. Periode yang punya entri tidak bisa dihapus.
3. Halaman publik susunan pengurus menggabungkan pengurus anggota dan entri nama, menurut Urutan Tampil.
4. **Halaman publik `/susunan-pengurus/sejarah`** "Ketua dari Masa ke Masa": semua periode aktif + arsip, terbaru
   dulu, dengan tautan ke susunan lengkap. Ketua = jabatan diawali "Ketua Umum"; bila tidak ada, jabatan tepat "Ketua".
5. **Tahun berdiri** diisi admin di halaman Periode (setting `org_founded_year`), tidak ditebak dari periode tertua.
6. Masuk sitemap dan pemilih tautan publik.
Uji: smoke `officer-history` (termasuk "bukan pengelola ditolak"), uji lewat layar, audit.

Audit § 13 (`security-auditor`): 0 Critical, 0 High. Medium (ketua yang sudah keluar masih tampil di halaman
sejarah) dan Low (tahun berdiri tidak bisa dikosongkan) diperbaiki. **Deploy:** migration `0132` sebelum kode.

## 14. Tata letak susunan pengurus & sejarah (diminta 2026-12-30)
Hanya tampilan publik + isian "Urutan Tampil". Tanpa migration.

1. `/susunan-pengurus`: **divisi bernomor urut sama = satu baris**, bersebelahan, masing-masing dengan judulnya
   (dikoreksi user). Baris diurutkan dari nomor 0 ke bawah; bila semua nomor 0, menurut hirarki induk divisi. Pengurus tanpa divisi (termasuk nama lama) tampil paling atas.
2. "Urutan Tampil" hanya **0 = koordinator** (paling depan, latar warna utama tenant) dan **1** (bawaan baru).
   Nilai lama selain 0 dibaca sebagai 1. Nilai lama 0 akan tampil sebagai koordinator sampai diubah admin.
3. `/susunan-pengurus/sejarah`: kartu berjajar ke samping (pindah baris bila penuh), periode paling lama dulu.
4. Judul (SEO): `<h1>` "Susunan Pengurus <nama periode>", `<h2>` nama divisi, orang sebagai daftar. Judul baris
   paling atas disembunyikan dari layar (tetap ada di HTML); jabatan tetap tampil di kartu.
5. Daftar pengurus di dashboard (`/app/{slug}/pengurus`) memakai urutan divisi yang sama.
