# Rencana: Program Sinergi (halaman pasar terarah)

Status: **rencana, belum dikoding** (2026-12-25). Bagian dari modul **Anggota**.

## 1. Tujuan
Tenant membuat halaman program untuk satu pasar (pesantren, wisata, sekolah, dll), misal
`forbis.id/sinergi-forbis-dan-pesantren`. **Publik adalah pasarnya**: datang dengan kebutuhan, melihat anggota
yang bisa membantu, lalu menghubungi langsung. Program bebas dibuat tenant, tidak khusus pesantren.

Bedanya dengan direktori usaha: disusun menurut **kebutuhan pasar**, hanya berisi usaha yang ikut atau dipilih.
Bedanya dengan Sinergi (`rencana-sinergi-anggota.md`): itu antar-anggota, ini anggota ke publik.

## 2. Isi satu program
- Judul, alamat (slug), pengantar, gambar bagikan, status draf/terbit.
- **Kategori kebutuhan** buatan tenant ("Perlengkapan Asrama", "Pelatihan", "Website", "Magang/PKL").
- Saringan **daerah** (kabupaten/kota dari data usaha), untuk program seperti wisata.
- Peserta: usaha + kategori + **penawaran singkat**. Satu usaha boleh di lebih dari satu kategori.

Nama, logo/foto, lokasi, WhatsApp, telepon, sosmed, website **diambil dari data usaha** (tidak diisi ulang,
tidak disalin). Data usaha berubah → halaman ikut.

## 3. Dua jalan masuk peserta

### 3.1 Anggota ikut sendiri (dari akun)
Syarat:
- Terverifikasi: punya akun dan keanggotaan aktif di tenant itu (forum: sudah disetujui).
- Usaha lengkap: nama, bidang usaha, deskripsi, logo atau foto, nomor WhatsApp, kabupaten/kota.
  Yang kurang disebutkan satu per satu, dengan tautan untuk melengkapi.

Langkah: pilih usaha → pilih kategori → tulis penawaran singkat → setujui "nomor WhatsApp usaha saya
ditampilkan di halaman ini". Boleh berhenti kapan saja (langsung hilang).

### 3.2 Admin memilihkan (owner, ketua, sekretaris)
**Penting:** pengurus tahu usaha mana yang layak jadi percontohan dan menarik, jadi halaman tidak boleh
menunggu anggota mengklik dulu.
- Cari usaha anggota tenant (nama, bidang, daerah), masukkan ke kategori, tulis atau pakai deskripsi usaha
  sebagai penawaran, tandai **Unggulan**, atur urutan. Langsung tampil.
- Kekurangan data ditampilkan sebagai peringatan; admin tetap boleh memasukkan asal nama, bidang, dan daerah ada.
- **Privasi:** nomor hanya tampil bila anggota sudah menandainya publik, atau sudah menyetujui di akunnya.
  Selain itu kartu tetap tampil dan pengunjung memakai "Sampaikan kebutuhan".
- Anggota diberi tahu dan bisa: menyetujui nomor tampil, menyunting penawaran, atau **mengeluarkan usahanya**.
  Usaha yang dikeluarkan pemiliknya tidak bisa dimasukkan lagi oleh admin tanpa persetujuannya.

## 4. Halaman publik
- Tanpa login. Per kategori, unggulan di atas, saringan daerah.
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
| Admin → Anggota → Program Sinergi | owner, ketua, sekretaris | buat/terbit program, kategori, pilih peserta, lihat klik dan kebutuhan |
| sama | peran kustom dengan izin Anggota | mengikuti level izinnya |
| Akun → Sinergi → Program | anggota | ikut, sunting penawaran, berhenti, lihat klik dan kebutuhan |

## 7. Data (rancangan awal, butuh migration)
`sinergi_programs`, `sinergi_program_categories`, `sinergi_program_listings` (usaha, kategori, penawaran,
sumber anggota/admin, unggulan, urutan, persetujuan nomor, dikeluarkan pemilik), `sinergi_program_inquiries`,
`sinergi_program_clicks` (hitungan harian). Semua membawa `tenant_id`.

## 8. Keamanan yang wajib diuji
- Usaha yang dipilih harus milik anggota tenant itu; admin tenant lain tidak bisa melihat atau mengubah.
- Nomor tidak boleh tampil tanpa izin (§ 3.2), termasuk lewat data halaman.
- Formulir kebutuhan: batas laju, anti-spam, isi tidak dirender sebagai HTML; data pengunjung dihapus setelah
  jangka waktu tertentu.
- Alamat program tidak bentrok dengan halaman, post, atau rute tetap.

## 9. Tahapan usulan
1. Program + kategori + **admin memilih usaha** + halaman publik + hitung klik. (Sudah bisa disebar.)
2. Anggota ikut sendiri dari akun.
3. Formulir "Sampaikan kebutuhan".

## 10. Belum diputuskan (saran dalam kurung)
1. Peserta yang ikut sendiri langsung tampil atau disetujui pengurus dulu? (disetujui dulu)
2. Profesional ikut juga, atau hanya usaha? (keduanya; usaha dulu di tahap 1)
3. Magang/PKL cukup kategori dengan kuota dan periode, atau pendaftaran santri? (kategori dulu)
4. Anggota yang belum punya akun boleh dipilih admin? (boleh, dengan aturan nomor § 3.2)
5. Berapa lama data kebutuhan pengunjung disimpan? (6 bulan)

Tidak termasuk: transaksi/pembayaran, ulasan, keikutsertaan berbayar.
