# Rencana: Program Sinergi (halaman pasar terarah)

Status: **rencana, belum dikoding** (2026-12-25). Bagian dari modul **Anggota**.

## 1. Tujuan
Tenant membuat halaman program untuk satu pasar (pesantren, wisata, sekolah, dll), misal
`forbis.id/sinergi-forbis-dan-pesantren`. **Publik adalah pasarnya**: datang dengan kebutuhan, melihat anggota
yang bisa membantu, lalu menghubungi langsung. Program bebas dibuat tenant, tidak khusus pesantren.

Bedanya dengan direktori usaha: disusun menurut **kebutuhan pasar**, hanya berisi usaha yang ikut atau dipilih.
Bedanya dengan Sinergi (`rencana-sinergi-anggota.md`): itu antar-anggota, ini anggota ke publik.

## 2. Isi satu program
- Nama program, alamat (slug), **deskripsi dengan editor yang sama dengan tulisan website**, gambar, status
  draf/terbit.
- **Kategori kebutuhan** buatan tenant ("Perlengkapan Asrama", "Pelatihan", "Website", "Magang/PKL").
- Saringan **daerah** (kabupaten/kota dari data usaha), untuk program seperti wisata.
- Peserta: usaha + kategori + **penawaran singkat**. Satu usaha boleh di lebih dari satu kategori.

Nama, logo/foto, lokasi, WhatsApp, telepon, sosmed, website **diambil dari data usaha** (tidak diisi ulang,
tidak disalin). Data usaha berubah → halaman ikut.

## 3. Satu formulir keikutsertaan, dua tempat mengisi
**Sama persis** (satu komponen dan satu aturan), bedanya hanya tempat mengisi:

| Tempat | Pengisi | Langkah awal |
|---|---|---|
| Akun anggota | anggota sendiri | pilih usahanya |
| Admin (owner, ketua, sekretaris) | pengurus atas nama anggota | pilih anggota → pilih usahanya |

Isian: **program → kategori → penawaran singkat**.

Admin penting bisa mengisikan karena pengurus tahu usaha mana yang layak jadi percontohan dan menarik;
halaman tidak boleh menunggu anggota mengklik dulu.

Syarat (sama untuk keduanya):
- Anggota terverifikasi: punya akun dan keanggotaan aktif di tenant itu (forum: sudah disetujui).
- Usaha lengkap: nama, bidang usaha, deskripsi, logo atau foto, nomor WhatsApp, kabupaten/kota.
  Yang kurang disebutkan satu per satu; anggota atau admin melengkapi data usahanya.

**Nomor WhatsApp:** anggota yang mengisi sendiri sekaligus menyetujui "nomor WhatsApp usaha saya ditampilkan".
Persetujuan itu tidak bisa diwakili: bila admin yang mengisikan, nomor tampil hanya jika anggota sudah
menandainya publik atau menyetujuinya kemudian di akunnya.

Anggota bisa menyunting penawaran atau berhenti, termasuk yang diisikan admin.

## 4. Halaman publik
- Tanpa login. Per kategori, saringan daerah.
- Kartu: logo/foto, nama, penawaran, daerah, tombol **WhatsApp**, tautan ke halaman usaha.
- Tombol **Sampaikan kebutuhan Anda**: nama, nomor WhatsApp, kategori, isi kebutuhan → diteruskan ke
  peserta kategori itu (email + daftar di akun anggota, bukan WhatsApp massal). Pengurus melihat semua.
- Judul dan gambar rapi saat dibagikan.

## 5. Ukuran minat
| Siapa | Melihat |
|---|---|
| Anggota | klik WhatsApp miliknya + kebutuhan yang masuk kepadanya |
| Admin | klik per kategori dan per peserta, semua kebutuhan masuk |

Klik dihitung per hari, tanpa menyimpan data pengunjung. Klik berarti minat, bukan transaksi.

## 6. Menu dan izin
| Tempat | Siapa | Bisa |
|---|---|---|
| Admin → Anggota → Program Sinergi | owner, ketua, sekretaris | buat/terbit program, kategori, isikan keikutsertaan anggota, lihat klik dan kebutuhan |
| sama | peran kustom dengan izin Anggota | mengikuti level izinnya |
| Akun → Sinergi → Program | anggota | ikut, sunting penawaran, berhenti, lihat klik dan kebutuhan |

## 7. Data (rancangan awal, butuh migration)
`sinergi_programs`, `sinergi_program_categories`, `sinergi_program_listings` (usaha, kategori, penawaran,
diisi oleh anggota/admin, persetujuan nomor), `sinergi_program_inquiries`,
`sinergi_program_clicks` (hitungan harian). Semua membawa `tenant_id`.

## 8. Keamanan yang wajib diuji
- Usaha yang dipilih harus milik anggota tenant itu; admin tenant lain tidak bisa melihat atau mengubah.
- Nomor tidak boleh tampil tanpa izin (§ 3), termasuk lewat data halaman.
- Formulir kebutuhan: batas laju, anti-spam, isi tidak dirender sebagai HTML; data pengunjung dihapus setelah
  jangka waktu tertentu.
- Alamat program tidak bentrok dengan halaman, post, atau rute tetap.

## 9. Tahapan (urutan dari user)
1. **Mesin program:** nama, kategori, deskripsi (editor), terbit. Setelah terbit muncul **pemberitahuan di akun
   anggota** yang membuka halaman baca program.
2. **Formulir keikutsertaan** (satu komponen: admin dan anggota) + halaman publik + hitung klik.
3. Formulir "Sampaikan kebutuhan".

Tahap 1 dan 2 sebaiknya naik ke server bersamaan, supaya anggota yang diberi tahu bisa langsung ikut.

### 9.1 Pemberitahuan
Memakai mesin Pengumuman (`rencana-pengumuman.md` § 5): program terbit → lonceng anggota. **Pengumuman
dikerjakan lebih dulu.**

## 10. Keputusan (2026-12-25, saran dipakai; user: "gass poll sampai selesai")
1. Yang ikut sendiri **disetujui pengurus dulu**; yang diisikan pengurus langsung tampil.
2. Usaha dulu (profesional menyusul). 3. Magang/PKL = kategori.
4. Pengurus boleh mengisikan anggota yang belum punya akun. 5. Data pengunjung disimpan 6 bulan.

Tidak termasuk: transaksi/pembayaran, ulasan, keikutsertaan berbayar, sitemap.

## 11. Rincian pembuatan
- Tabel di schema `public` dengan `tenant_id` (merujuk usaha anggota yang global) — migration 0112.
- Alamat `/{tenant}/{slug-program}` lewat rute tangkap-semua: halaman website menang, lalu program, lalu post.
  Slug ditolak bila rute tetap, halaman, atau post sudah memakainya.
- Anggota mengubah penawaran/kategori → kembali menunggu persetujuan.
- Nomor WhatsApp **tidak pernah ada di halaman**: tombol menuju `/api/program/wa` yang mencatat klik lalu
  mengalihkan ke WhatsApp, hanya bila nomor diizinkan (persetujuan peserta atau nomor usaha publik).
- Kartu hanya tampil bila: program terbit, disetujui, usaha aktif, pemiliknya masih anggota aktif.
- "Sampaikan kebutuhan": batas 3/jam per alamat IP, 50/hari per program, kolom jebakan bot; email ke peserta
  kategori (maksimal 30). Anggota hanya melihat kebutuhan yang masuk sesudah ia disetujui.

## 12. Status (2026-12-25) — kode selesai, BELUM push/deploy

Teruji: `apps/web/scripts/smoke-sinergi-program.ts`, type-check, build, dan uji browser lokal (buat + terbitkan program,
admin mengisikan peserta, halaman publik, formulir kebutuhan, halaman anggota, tombol WhatsApp + hitung klik).
Belum diuji di browser: unggah gambar/galeri program, formulir ikut dari sisi anggota, HP, custom domain, email sungguhan.

Hasil audit (0 Critical, 1 High, 1 Medium, 6 Low) dan tindakannya:
- Kuota email platform (High): maks 5 penerima per kiriman (acak bergiliran), 20 email/hari per tenant, 40 total
  (di memori, ulang dari nol saat restart); maks 3 kiriman per nomor per hari; pesan tidak boleh berisi tautan.
  Peserta yang tidak kebagian email tetap melihat kebutuhan di akunnya.
- Retensi 6 bulan: ikut cron harian `cleanup-pengajuan-produsen` (tidak perlu baris crontab baru).
- Persetujuan WhatsApp melekat pada nomor (`wa_consent_number`): nomor diganti → tombol mati sampai disetujui lagi.
- Batas 50/hari per program atomik; usaha nonaktif tidak melihat kebutuhan; alamat program didahulukan atas halaman
  website yang dibuat belakangan dengan alamat sama (halaman itu tidak tampil — editor halaman belum memperingatkan).
- Diterima sebagai risiko: nomor yang sudah disetujui bisa dikumpulkan lewat tombol WhatsApp (dibatasi 30/menit per IP);
  angka klik bisa digelembungkan; menghapus kategori ikut menghapus kebutuhan masuknya (tertulis di formulir).

Deploy: migration `0112` WAJIB sebelum build (tanpa tabel itu, alamat satu segmen selain halaman akan error).


### 12.1 Anti-banjir (2026-12-25, audit kedua: 0 Critical, 1 High, 4 Medium, 6 Low)

Berlaku: batas simpan di DB (10/jam dan 50/hari per program, 100/hari per tenant, 3/hari per nomor), kiriman kembar
diabaikan, per pengunjung 20 percobaan dan 3 kiriman per jam; email ke peserta (maks 5), ke email organisasi
(1/jam per program, 6/hari), 2/hari per penerima, 20/hari per tenant, 40 total; tautan/domain/email ditolak; peringatan
"belum diverifikasi"; pengurus bisa menghapus kiriman; klik dihitung sekali per pengunjung per hari.
Kategori tanpa peserta: email organisasi bertanda "belum ada peserta".

**Masih terbuka:**
- (High) Penyerang dengan beberapa IP masih bisa membuat formulir "penuh" bagi pengunjung asli. Penangkalnya captcha
  (Cloudflare Turnstile) — butuh site key + secret key dari akun Cloudflare.
- Nginx belum memakai `real_ip_header CF-Connecting-IP`: di jalakarta.com pengunjung berbagi jatah per IP edge.
- Filter tautan tidak sempurna; nomor pengirim tidak diverifikasi.

## 13. Tampilan kartu, filter kategori, dan Turnstile (2026-12-26)

Permintaan user; push ditahan sampai Turnstile ikut selesai.

**Kartu** mengikuti arsip usaha: grid 2/3/4 kolom, sampul + logo, label kategori program, nama usaha, penawaran
(dipotong; klik kartu = dialog penawaran lengkap), daerah, pemilik (hanya bila modul Usaha aktif, sama dengan arsip),
tombol WhatsApp. Satu kartu per keikutsertaan (usaha × kategori).

**Filter:** Combobox kategori (label memuat jumlah; kategori kosong tetap tampil) + daerah. Di sisi browser, tanpa URL.

**Turnstile** pada formulir "Sampaikan kebutuhan":
- Env `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`, dibaca saat runtime. Salah satu kosong = mati (formulir tetap jalan).
- Server memverifikasi token (`siteverify`, cocokkan `action`) sebelum `createInquiry`; gagal/galat = ditolak.
  IP pengunjung tidak dikirim (di balik Cloudflare tanpa `real_ip`, yang terbaca IP edge).
- Token sekali pakai: widget di-reset setiap kiriman gagal.
- Paket gratis: maksimal 10 hostname per widget → setiap custom domain tenant yang memakai program harus didaftarkan,
  kalau tidak formulirnya tidak bisa dipakai di domain itu.

**Status 2026-12-26:** selesai kode. Teruji lokal dengan kunci uji Cloudflare: kartu, filter, dialog, lebar HP, kirim
formulir; `verifyTurnstile` menolak token kosong dan secret selalu-gagal. BELUM: kunci asli, custom domain.
Jangan pasang kunci uji di produksi (menerima token apa pun).

## 14. Perubahan arah formulir (2026-12-26, keputusan user)

Menggantikan bagian "kebutuhan pengunjung" di § 4 dan § 12.

- **Menghubungi penyedia = tombol WhatsApp di kartu**, dengan pesan terisi: informasi didapat dari website tenant
  (custom domain aktif, selain itu jalakarta.com), lalu titik-titik nama, lembaga, dan perihal.
- **Formulir hanya untuk yang tidak menemukan**, dan **hanya sampai ke pengurus** (daftar di halaman program + email
  organisasi). Tidak lagi diemail atau ditampilkan ke peserta. Kategori opsional (migration `0113`).
  Pengurus kelak meneruskannya sebagai pengumuman — belum dibuat.
- **Paginasi** 24 kartu per halaman (di browser; dengan filter).
- Formulir jadi **popup**, tombolnya di bawah paginasi.

**Status § 14:** selesai kode, teruji lokal (27 peserta: paginasi, popup, kirim tanpa kategori, teks WhatsApp).
BELUM: push, deploy, migration `0113` di VPS, kunci asli, custom domain. Belum dibuat: tombol meneruskan permintaan
menjadi pengumuman.

## 15. Tombol "Ikut program" (2026-12-26, laporan user setelah deploy)

- Label menyebut tenant: "Anggota {nama}? Ikut program ini".
- Tautannya ke `/login?redirect=…/akun/sinergi/program` (layout `/akun` menimpa tujuan jadi `/akun`); yang sudah login diteruskan.
- Sudah ikut (termasuk diisikan pengurus): halaman publik menampilkan "Ubah keikutsertaan saya"; di akun hanya
  Ubah / Berhenti ikut. Konsekuensi: anggota tidak bisa menambah usaha/kategori kedua sendiri (pengurus masih bisa).
- Belum: alur "Daftar sekarang" dari halaman login tidak membawa tujuan.

## 16. SEO dan sitemap (2026-12-26)

- Kolom `sinergi_programs.seo` (jsonb, migration `0114`): meta title/desc, keyword, OG title/desc/image, twitter card,
  canonical, robots. Kosong = judul, ringkasan, dan gambar program.
- Admin: `SeoPanel` di form program, tanpa isian Schema (aplikasi belum mencetak JSON-LD di halaman mana pun).
- Sitemap: program terbit yang bukan `noindex` ikut di `sitemap-pages.xml` dan `page-sitemap.xml`.
- Server memvalidasi: canonical hanya http(s), robots/twitter card dari daftar tetap, OG image harus media tenant itu.

**Status § 16:** selesai kode. Teruji lokal: meta di halaman publik, kedua sitemap, noindex, pembersihan isian.
BELUM: panel SEO admin di browser, push, deploy.
