# Temuan saat menyusun dokumentasi

Dicatat sambil mencoba alur di lokal. Yang belum diberi tanda **DIPERBAIKI** masih menunggu keputusan user.

**DIPERBAIKI 2027-01-01** (belum push/deploy): 1, 29, 41, 42, 53. **2027-01-02:** 67, 68 (panduannya sudah disesuaikan). Panduan yang perlu disesuaikan ada di
`docs/tinjauan-dokumentasi.md` § C.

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

## Tahap 4: Keuangan, Donasi, Event, Toko (2027-01-01)

Urut dari yang paling penting.

| # | Temuan | Dampak |
|---|---|---|
| 29 | **Menyetujui mitra selalu gagal** (500). `approveMitraAction` menyimpan ID pengguna ke `mitras.approved_by`, sedangkan kolom itu di `create-tenant-schema.ts:1530` menunjuk ke `officers(id)`. Tidak ada pesan apa pun di layar | Sistem mitra tidak bisa dipakai. Panduan mitra untuk pengurus ditahan sampai diperbaiki; alur gambarnya sudah siap (`alur/mitra-toko.ts`) |
| 30 | Halaman **Pencairan** menampilkan "Anda hanya bisa melihat modul ini. Perubahan tidak akan tersimpan." kepada Bendahara, padahal ia bisa menyetujui dan mencatat transfer | Bendahara mengira pekerjaannya tidak tersimpan. Sudah dijelaskan di panduan |
| 31 | Pesanan tiket lewat keranjang muncul dua kali di daftar peserta selama menunggu verifikasi (baris pendaftaran + baris tagihan "belum terdaftar"); setelah dikonfirmasi tinggal satu | Jumlah "Total Daftar" dan "Menunggu" lebih besar dari sebenarnya. Terlihat pada data contoh yang pendaftarannya dibuat langsung, perlu dicek ulang dengan pembelian sungguhan |
| 32 | Pengeluaran: orang yang mengajukan bisa menyetujui dan menandai dibayar sendiri | Tahap persetujuan tidak memisahkan siapa pun. Perlu keputusan: disengaja atau tidak |
| 33 | Bendahara tidak bisa mencatat donasi (hanya melihat), tetapi tombol **Input Donasi** dan **Edit** tetap tampil di halaman campaign | Membingungkan. Sudah ditulis di panduan |
| 34 | Daftar Produsen di layar 1280px: tombol aksi di kolom kanan terpotong | Harus digeser ke samping |
| 35 | Halaman Pengaturan Toko lebih tinggi dari layarnya (1643px pada layar 800px), jadi ada ruang kosong di bawah bila digulir habis | Tampilan saja |
| 36 | Bukti bayar yang dibuka besar tidak tertutup dengan tombol Escape | Kecil |
| 37 | Halaman pencairan sisi pengurus memakai kalimat untuk produsen ("Hak Anda dari tiap pesanan") | Tulisan saja |
| 38 | HP: baris Riwayat Pembayaran di tagihan berdesakan; lencana statusnya keluar dari tepi kanan | Tampilan saja |
| 39 | Event: tulisan "Jam mengikuti timezone tenant" menumpuk di atas label Waktu Mulai | Tampilan saja |
| 40 | Tulisan Inggris: "Cart" sebagai sumber tagihan, "Suitable for thermal printing", "Generate Laporan", "Customer" | Tulisan saja |

Scan QR diuji dengan kamera tiruan yang menampilkan kode QR tiket contoh: terbaca dan pesertanya tercatat hadir.
Kamera HP sungguhan belum dicoba. Tombol COD masih ada di Pengaturan Toko; sengaja tidak dijelaskan.

## Tahap 5: Surat, Notulensi, Program Kerja, Laporan Tahunan, Dokumen (2027-01-01)

Urut dari yang paling penting.

| # | Temuan | Dampak |
|---|---|---|
| 41 | **Tombol "Tambah laporan" di halaman program kerja kembali ke daftar program.** Alamat dasarnya sudah memuat `?periode=` (`program-view.tsx:62`), lalu disambung `/{id}/pelaksanaan/baru` di baris 178. Klik laporan yang sudah ada (baris 181) memakai alamat yang sama | Laporan pelaksanaan, berkas, dan verifikasinya tidak bisa dibuka lewat layar. Panduannya ditahan (`alur/melaporkan-program-kerja.ts` sudah siap). Sementara itu panduan memakai jalan lain: isi kegiatan di Laporan Tahunan, lalu **Tautkan kegiatan** |
| 42 | Surat baru: **Kirim Surat** dan **Arsipkan** tetap menyimpan sebagai Draft, karena `createLetterAction` selalu menulis `status: "draft"`. Lampiran dan layout tanda tangan yang diisi sebelum simpan pertama juga tidak ikut tersimpan | Pengurus mengira surat sudah terkirim, atau tanda tangannya hilang. Sudah ditulis di panduan: simpan draft dulu |
| 43 | Tulisan "Pilih Jenis Surat di sidebar terlebih dahulu", padahal di layar 1280px dan HP pilihan itu ada di atas, bukan di samping | Membingungkan |
| 44 | Halaman Semua Dokumen menampilkan dua tombol **Tambah Dokumen** sekaligus | Tampilan saja |
| 45 | HP: di halaman surat, tautan "Surat Keluar" dan tombol-tombol di sebelahnya berdesakan, tulisannya patah | Tampilan saja |
| 46 | HP: tombol **WA saya** dan **WA organisasi** di halaman Tanda Tangan Penerima keluar dari tepi kanan | Harus digeser |
| 47 | HP: lembar surat di editor lebih lebar dari layar, sehingga isi surat terpotong | Menulis surat sebaiknya dari komputer |
| 48 | HP: formulir **Tambah Dokumen** terbelah dua kolom, kolom judul dan berkas hanya selebar dua jari (`dokumen-form.tsx`, sidebar `w-64` tetap di samping) | Hampir tidak bisa dipakai di HP. Panduan menyarankan komputer. Tombol **Upload Versi Baru** di halaman dokumen juga keluar dari tepi kanan |
| 49 | Tulisan Inggris: Generate, Assign Penandatangan, Padding, Choose File, Upload Versi Baru, Download | Tulisan saja |

Tidak dicoba: mengirim email dan WhatsApp surat ke orang sungguhan (sengaja tidak tersambung).

## Tahap 6: Website, Media, Pengumuman, Akun, Pengaturan, pendaftaran organisasi

| # | Temuan | Dampak |
|---|---|---|
| 50 | Kartu WhatsApp di Pengaturan → Notifikasi menampilkan nama pengaturan server (`WHATSAPP_SERVICE_URL`, `WHATSAPP_API_PASS`, GOWA) kepada pengurus | Bukan kebocoran nilai, tetapi membingungkan dan tidak perlu dilihat pengurus |
| 51 | HP: tombol **Putuskan** dan **Nonaktifkan** di kartu WhatsApp keluar dari tepi kanan | Harus digeser |
| 52 | HP: panel keterangan gambar di Media menghimpit daftar gambar sampai selebar beberapa piksel | Daftar tidak bisa dipakai sampai panel ditutup |
| 53 | Halaman Domain menulis alamat bawaan `app.jalakarta.com/{slug}`, padahal alamat sebenarnya `jalakarta.com/{slug}` | Pengurus bisa membagikan alamat yang salah |
| 54 | Website publik berisi tulisan Inggris di footer: Useful Links, Contact Us, Stay Connected, Support Our Social Media, Navigation | Tulisan saja |
| 55 | Dashboard Website memakai campuran istilah Inggris: Posts, Published, Archived, Parent, Featured Image, Singleton, Alt Text, Title | Tulisan saja |
| 56 | HP: di jendela Edit Hero Banner, pilihan **Warna Judul** keluar dari tepi kanan | Harus digeser |
| 57 | Landing Page baru berisi tombol "Pelajari Lebih" yang tujuannya `#` | Tombol tidak ke mana-mana bila pengurus tidak mengubahnya. Sudah diingatkan di panduan |

Tidak dicoba: memindai QR WhatsApp dengan HP sungguhan, mengirim email lewat Gmail/Resend, membaca gambar QRIS sungguhan,
memasang domain sungguhan, dan mendaftar akun baru lewat email sampai selesai (pemeriksaan anti-robot tidak dilewati).

## Tahap 7: Produsen

| # | Temuan | Dampak |
|---|---|---|
| 58 | HP: di halaman satu produk produsen, tombol Ubah, Tayangkan, dan Hapus menutupi judul produk | Judul tidak terbaca |
| 59 | HP: daftar paket di halaman batch masih tabel lebar. Tombol **Input Resi** baru terlihat setelah digeser ke samping (`pengiriman/[batchId]/page.tsx`) | Produsen yang bekerja dari HP bisa mengira tombolnya tidak ada. Sudah diingatkan di panduan. Tabel voucher dan rincian pencairan juga terpotong |
| 60 | Portal memakai kata "tenant" ("Bagi hasil tenant", "bagian tenant tidak berkurang") | Kata ini tidak dikenal produsen. Lebih jelas "organisasi" |
| 61 | Jendela cetak label berbahasa campuran: "Print Format", "Suitable for thermal printing" | Tulisan saja |

| 62 | Owner tidak bisa dipindahkan dari dashboard (`INVALID_ROLE_MESSAGE` di `lib/permissions.ts`) | Saat owner berganti, organisasi harus menghubungi pengelola. Sudah ditulis begitu di panduan "Saat pengurus berganti" |
| 63 | Anggota tidak bisa meminta salinan atau penghapusan data dari akunnya | Panduan mengarahkan ke pengurus atau email pengelola di `/privasi`. Email pengelola harus sudah terisi di pengaturan platform |

| 64 | Setelah **Setujui** diklik, tab **Mitra Aktif** tetap (0) sampai halaman dimuat ulang (`mitra-admin-client.tsx`, `localMitras` tidak ikut diperbarui) | Pengurus mengira persetujuannya gagal. Sudah ditulis di panduan |
| 65 | Alasan menolak mitra tidak sampai ke pemohon: tidak ada pesan, dan halaman `/akun/mitra` tidak menampilkannya. Padahal kolomnya bertuliskan "untuk dikirim ke pemohon" | Anggota tidak tahu kenapa ditolak. Panduan menyarankan memberi tahu langsung |
| 66 | Komputer 1280 piksel: tombol **Tolak** di tabel pengajuan mitra terpotong di kanan | Harus menggeser tabel |

| 67 | Sesudah **Tidak mau gabung** diklik di `/akun`, popup hilang tetapi kartu "Anda belum menjadi anggota" tetap tampil sampai halaman dimuat ulang (`onboarding-guide.tsx`, `decline()` tidak memanggil `router.refresh()`) | Anggota mengira pilihannya tidak tersimpan |
| 68 | Anggota forum yang sudah aktif tetapi belum mengisi usaha/profesional/pesantren mendapat judul "Pendaftaran Anda belum selesai" dan teks "Wajib diisi sebelum bergabung" | Anggota lama bingung, seolah belum terdaftar |

Tidak dicoba: mencetak label di printer sungguhan dan pelacakan kurir sungguhan.
