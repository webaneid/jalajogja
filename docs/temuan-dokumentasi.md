# Temuan saat menyusun dokumentasi

Dicatat sambil mencoba alur di lokal. Belum diperbaiki, menunggu keputusan user.

## Cara menambah anggota (2027-01-01, organisasi contoh jenis forum)

| # | Temuan | Dampak |
|---|---|---|
| 1 | Pengurus bisa menyimpan nomor HP yang sudah dipakai anggota lain, tanpa peringatan. `upsertMemberContactAction` tidak memanggil `phoneTaken()`, padahal aturannya wajib (`docs/audit-akun-2026-12.md`) | Dua anggota satu nomor; nomor dipakai untuk login dan OTP |
| 2 | Kolom **Email** dan **Status Domisili** wajib, tetapi tidak bertanda bintang merah. Di `/akun/lengkapi` formulirnya sama | Pengguna baru tahu setelah muncul pesan galat |
| 3 | Di halaman Edit Anggota, tulisan **Provinsi:** di bawah Tempat Lahir kosong (saat menambah terisi "Jawa Timur") | Tampilan saja |
| 4 | Anggota sudah tersimpan sejak bagian pertama. Bila ditinggalkan lalu diulang dari awal, datanya ganda tanpa peringatan (kecuali NIK diisi) | Data ganda. Sudah ditulis di panduan |
| 5 | Pertanyaan "Apakah **Anda** Wali Santri?" dan "tempat **Anda** berdomisili" muncul juga saat pengurus mengisi data orang lain | Membingungkan |

## Tahap 2: Mulai, Anggota, Pengurus (2027-01-01, organisasi contoh jenis forum)

| # | Temuan | Dampak |
|---|---|---|
| 6 | Tabel hak akses (Pengurus → Pengaturan → Role Kustom, juga jendela **Buat Role**) punya 5 pilihan tetapi disusun untuk 4 kolom (`grid-cols-[1fr_repeat(4,80px)]` di `roles-manage-client.tsx`). Pilihan **Tidak** turun ke baris bawah | Tabel sulit dibaca, mudah salah pilih |
| 7 | Anggota hasil impor di forum berstatus Menunggu Persetujuan, tetapi tidak muncul di **Anggota Pending** dan tidak dihitung di angkanya. Pesan selesai impor hanya menyebut "perlu login sendiri dan melengkapi profil" | Pengurus tidak tahu harus menyetujui. Sudah ditulis di panduan |
| 8 | Hasil impor menulis "1 anggota dilengkapi datanya" walaupun catatan barisnya "tidak ada yang perlu dilengkapi" | Angka menyesatkan |
| 9 | Di HP, tombol **Reset** di pencarian Data Anggota terpotong di tepi kanan | Sulit ditekan |
| 10 | Di HP, tab detail anggota (Pesantren, Profesional) menimpa kotak Identitas Pribadi | Tampilan |
| 11 | Halaman utama dashboard menampilkan angka keuangan dan semua **Aksi Cepat** ke semua peran, termasuk yang tidak punya izin menu itu | Kartu menu memang disengaja (CLAUDE.md), angka uangnya perlu dipastikan |
| 12 | Keterangan role bawaan Sekretaris hanya menyebut "keuangan read", padahal Toko dan Donasi juga hanya lihat. Peran **Ikut Divisi** tidak dijelaskan di halaman itu | Membingungkan |
| 13 | Istilah bahasa Inggris atau teknis masih terlihat: Skip, Sector, Upload & Preview, role, tenant, read, default | Sudah dijelaskan di Arti istilah |
| 14 | Contoh isian **Informasi Pendaftaran** memakai nama organisasi lain (FORCREATOR) | Membingungkan organisasi lain |
| 15 | Di HP, tombol "Anggota …? Ikut program ini" di halaman program sinergi melewati tepi kanan bila nama organisasinya panjang | Tampilan |

## Pertanyaan
- Pengiriman kode aktivasi dan undangan lewat email atau WhatsApp tidak bisa dicoba di lokal (sengaja tidak tersambung).
  Yang sudah dicoba: tampilkan kode, aktivasi, terima undangan pengurus. Penerimaan undangan **staf** belum dicoba.
- Status setelah menambah anggota di organisasi jenis **cabang** belum dicoba, jadi belum ditulis di panduan.

## Tahap 3: Anggota dan pengunjung (2027-01-01, organisasi contoh jenis forum)

Urut dari yang paling penting.

| # | Temuan | Dampak |
|---|---|---|
| 16 | `/statistik` mati total ("Application error", `Cannot read properties of undefined (reading 'getRootNode')`) bila Google Maps menolak dimuat. Terulang 3 dari 3 di lokal, karena kunci Maps tidak berlaku untuk `localhost` | Bila kuota atau kunci Maps bermasalah di produksi, seluruh halaman hilang, bukan petanya saja |
| 17 | HP: kartu anggota hijau di Beranda akun menutupi tombol **Daftar menjadi Anggota** dan pemberitahuan **Ada perubahan data Anda yang menunggu persetujuan** | Tombol hampir tidak bisa diketuk. Sudah ditulis jalan keluarnya di panduan |
| 18 | Halaman `/kesediaan/{token}` tertutup jendela **Isi Data Usaha / Pesantren / Profesional** bila pembukanya sedang masuk sebagai anggota yang belum mengisinya | Penerima tidak bisa menjawab surat kecuali keluar dulu dari akunnya |
| 19 | Pendaftar yang masih menunggu persetujuan sudah tampil di Direktori Anggota publik | Keputusan lama "tampil semua dulu"; dicatat supaya diingat |
| 20 | Checkout: berat paket di bawah 1 kg tertulis **0 g** (`checkout-form.tsx:818`, gram dibagi 1000 lalu dibulatkan). Ongkos kirim tetap dihitung benar (250 g) | Tampilan saja, tetapi membuat pembeli ragu |
| 21 | Setelah menyimpan Usaha atau Pesantren, layar tetap di bagian bawah halaman | Pesan berhasil tidak terlihat |
| 22 | Alamat Kirim dan pengajuan Mitra: daftar lokasi terbuka lagi setelah dipilih dan menutupi kolom di bawahnya | Membingungkan |
| 23 | Formulir pesantren di HP: tulisan "Asatidz", "Asatidzah", dan "Total Asatidz" bertumpuk | Tampilan saja |
| 24 | Foto Saya: tombol hapus hanya muncul saat penunjuk diarahkan | Di HP tombolnya tidak terlihat |
| 25 | Halaman Event di akun menulis alamat organisasi ("di forum-contoh"), bukan namanya | Tampilan saja |
| 26 | Tulisan Inggris di halaman publik: status **Active** di kartu akun, "Useful Links", "Contact Us", "Navigation" di kaki halaman, "Estimasi 1 day" di pilihan kurir | Tampilan saja |
| 27 | Direktori Anggota memakai pilihan biasa, direktori lain memakai pilihan berpencarian | Tidak seragam dengan aturan tampilan |
| 28 | Circle Sinergi menampilkan anggota lintas organisasi | Disengaja. Sudah ditulis di panduan supaya anggota tahu |

Tidak dicoba: masuk dengan Google (kuncinya tidak ada di lokal) dan pembayaran QRIS.
