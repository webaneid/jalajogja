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
Belum ada sistem pengumuman umum; yang ada hanya tanda "baru" Sinergi. Untuk program: tanda angka di menu
akun + kartu "Program baru" di beranda akun, hilang setelah dibuka. Hanya untuk anggota tenant itu. Tanpa
WhatsApp massal. Pusat notifikasi umum tidak dibuat sekarang.

## 10. Belum diputuskan (saran dalam kurung)
1. Peserta yang ikut sendiri langsung tampil atau disetujui pengurus dulu? (disetujui dulu)
2. Profesional ikut juga, atau hanya usaha? (keduanya; usaha dulu di tahap 1)
3. Magang/PKL cukup kategori dengan kuota dan periode, atau pendaftaran santri? (kategori dulu)
4. Bolehkah admin mengisikan anggota yang belum punya akun? (boleh, dengan aturan nomor § 3)
5. Berapa lama data kebutuhan pengunjung disimpan? (6 bulan)

Tidak termasuk: transaksi/pembayaran, ulasan, keikutsertaan berbayar.
