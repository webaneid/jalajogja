// Syarat Layanan dan Kebijakan Privasi platform Jalakarta.
// Ubah isi → naikkan LEGAL_VERSION (persetujuan dicatat per versi, tabel public.terms_acceptances).
export const LEGAL_VERSION = "2027-01-02";
export const LEGAL_DATE = "2 Januari 2027";

export type LegalSection = { title: string; body: (string | string[])[] };

export const TERMS: LegalSection[] = [
  { title: "1. Pengertian", body: [[
    "Jalakarta: platform digital di jalakarta.com beserta website organisasi yang memakainya, dikelola oleh Webane (\u201cPengelola\u201d).",
    "Organisasi: PC IKPM, forum, atau marhalah di lingkungan IKPM Gontor yang terdaftar di Jalakarta.",
    "Pengurus: orang yang diberi akses mengelola Organisasi.",
    "Pengguna: setiap orang yang membuat akun atau memakai layanan, termasuk anggota dan masyarakat umum.",
  ]] },
  { title: "2. Persetujuan", body: [
    "Dengan membuat akun, mendaftarkan Organisasi, atau memakai layanan, Anda menyatakan telah membaca dan menyetujui Syarat ini serta Kebijakan Privasi. Bila Anda tidak setuju, jangan memakai layanan.",
    "Anda harus berusia 18 tahun atau sudah menikah. Bila belum, pemakaian harus dengan izin dan pengawasan orang tua atau wali.",
  ] },
  { title: "3. Layanan", body: [
    "Jalakarta menyediakan alat untuk mengelola organisasi, antara lain website, keanggotaan, surat dan tanda tangan digital, keuangan, event, donasi, toko, dokumen, dan laporan. Fitur dapat ditambah, diubah, atau dihentikan; perubahan yang berdampak besar diberitahukan lebih dulu.",
  ] },
  { title: "4. Akun", body: [[
    "Isi data dengan benar, lengkap, dan terbaru. Dilarang memakai identitas orang lain.",
    "Jaga kerahasiaan kata sandi dan perangkat Anda. Kegiatan lewat akun Anda dianggap dilakukan oleh Anda.",
    "Segera beri tahu kami bila menduga akun dipakai orang lain.",
    "Satu orang memakai satu akun untuk semua Organisasi.",
  ]] },
  { title: "5. Pendaftaran Organisasi", body: [
    "Jalakarta adalah platform tertutup khusus organisasi di lingkungan IKPM Gontor. Setiap pendaftaran diperiksa. Pengelola berhak menyetujui, meminta perbaikan, atau menolak, dengan menyebutkan alasannya.",
    "Pemohon menjamin bahwa ia berwenang mewakili Organisasi dan bahwa seluruh keterangan serta dokumen yang disampaikan asli. Keterangan palsu berakibat penolakan atau penutupan, dan dapat diproses sesuai hukum.",
    "Persetujuan pendaftaran bukan pengakuan resmi atas kedudukan hukum atau struktur organisasi. Bila terjadi perselisihan kepengurusan, Pengelola dapat membekukan akses sampai ada keputusan yang sah dari pihak berwenang di IKPM.",
  ] },
  { title: "6. Tanggung jawab Organisasi dan Pengurus", body: [[
    "Bertanggung jawab atas isi website, pengumuman, surat, dan konten lain yang dibuatnya.",
    "Hanya mengumpulkan dan memakai data anggota untuk keperluan organisasi, dengan dasar yang sah, dan memenuhi permintaan pemilik data.",
    "Tidak menjual, menyebarkan, atau memakai data anggota untuk kepentingan pribadi atau politik praktis tanpa persetujuan pemiliknya.",
    "Mengatur hak akses pengurus dan mencabutnya saat masa tugas berakhir.",
    "Mematuhi peraturan yang berlaku atas kegiatan penggalangan dana, penjualan barang, penyelenggaraan acara, zakat, wakaf, dan perpajakan.",
  ]] },
  { title: "7. Transaksi dan pembayaran", body: [
    "Pembayaran atas produk, tiket, donasi, iuran, atau tagihan dilakukan langsung ke rekening atau QRIS milik Organisasi atau penjual, dan dikonfirmasi oleh pengurus. Jalakarta tidak menampung dana tersebut.",
    "Organisasi atau penjual bertanggung jawab atas barang, jasa, pengiriman, pengembalian dana, penyaluran donasi, dan pelaporannya. Keluhan disampaikan kepada mereka; Pengelola dapat membantu menengahi.",
  ] },
  { title: "8. Biaya", body: [
    "Biaya langganan atau modul, bila diberlakukan, diberitahukan beserta rinciannya sebelum ditagihkan. Organisasi tidak dikenai biaya yang belum disetujuinya.",
  ] },
  { title: "9. Larangan", body: [[
    "Melanggar hukum, termasuk mengunggah konten yang mengandung penipuan, perjudian, pornografi, ujaran kebencian, fitnah, atau pelanggaran hak cipta.",
    "Mengambil data secara massal, mencoba menembus keamanan, menyebarkan program berbahaya, atau membebani layanan secara tidak wajar.",
    "Mengirim pesan massal yang tidak diminta lewat fitur email atau WhatsApp.",
    "Meniru orang atau organisasi lain.",
  ]] },
  { title: "10. Konten dan hak kekayaan intelektual", body: [
    "Data dan konten yang Anda masukkan tetap milik Anda atau Organisasi. Anda memberi Pengelola izin terbatas untuk menyimpan, memproses, dan menampilkannya sejauh diperlukan untuk menjalankan layanan.",
    "Perangkat lunak, desain, dan merek Jalakarta milik Pengelola dan tidak boleh disalin tanpa izin tertulis.",
  ] },
  { title: "11. Ketersediaan dan tanggung jawab", body: [
    "Kami berupaya menjaga layanan berjalan dan data aman, termasuk membuat cadangan berkala, tetapi tidak menjamin layanan bebas gangguan. Layanan dapat dihentikan sementara untuk pemeliharaan.",
    "Sejauh diizinkan hukum, Pengelola tidak bertanggung jawab atas kerugian tidak langsung, atau kerugian akibat kelalaian Pengguna, tindakan Organisasi atau pihak ketiga, dan keadaan di luar kendali yang wajar (keadaan kahar). Ketentuan ini tidak menghapus tanggung jawab yang menurut undang-undang tidak boleh dikesampingkan.",
  ] },
  { title: "12. Penangguhan dan pengakhiran", body: [
    "Akun atau Organisasi yang melanggar Syarat ini dapat ditangguhkan atau ditutup, dengan pemberitahuan dan kesempatan menjelaskan, kecuali keadaan mendesak menuntut tindakan segera.",
    "Anda dapat berhenti kapan saja. Organisasi yang berhenti dapat meminta salinan datanya sebelum data dihapus.",
  ] },
  { title: "13. Perubahan, hukum, dan sengketa", body: [
    "Syarat ini dapat diperbarui. Perubahan penting diberitahukan lewat email atau di dalam layanan sebelum berlaku.",
    "Syarat ini tunduk pada hukum Republik Indonesia. Sengketa diselesaikan lebih dulu secara musyawarah dalam 30 hari; bila tidak tercapai, diselesaikan di pengadilan negeri yang berwenang di wilayah kedudukan Pengelola, tanpa mengurangi hak konsumen menurut undang-undang.",
  ] },
];

export const PRIVACY: LegalSection[] = [
  { title: "1. Siapa yang mengelola data", body: [
    "Kebijakan ini disusun mengikuti Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.",
    "Pengelola (Webane) adalah pengendali data untuk akun Jalakarta dan pendaftaran Organisasi. Untuk data yang dikelola sebuah Organisasi (anggota, transaksi, surat, dan lainnya), Organisasi tersebut adalah pengendali data dan Pengelola memprosesnya atas nama Organisasi.",
  ] },
  { title: "2. Data yang diproses", body: [[
    "Identitas: nama, nomor stambuk, tahun lulus, tempat dan tanggal lahir, jenis kelamin, foto, dan NIK bila Anda mengisinya.",
    "Kontak dan alamat: email, nomor telepon dan WhatsApp, alamat.",
    "Riwayat dan profil: pendidikan, usaha, profesi, pesantren, serta keanggotaan organisasi.",
    "Transaksi: pesanan, tiket, donasi, tagihan, bukti pembayaran, dan data pengiriman.",
    "Pendaftaran Organisasi: jabatan pemohon dan dokumen pendukung.",
    "Data teknis: alamat IP, jenis peramban, waktu akses, catatan sistem, dan cookie.",
  ]] },
  { title: "3. Tujuan dan dasar pemrosesan", body: [[
    "Membuat dan mengamankan akun; memverifikasi keanggotaan dan Organisasi (pelaksanaan perjanjian dan persetujuan Anda).",
    "Menjalankan layanan yang Anda pakai, memproses transaksi, dan mengirim pemberitahuan (pelaksanaan perjanjian).",
    "Mencegah penipuan dan penyalahgunaan serta memperbaiki layanan (kepentingan yang sah).",
    "Memenuhi kewajiban hukum, termasuk pembukuan.",
  ]] },
  { title: "4. Siapa yang dapat melihat", body: [[
    "Pengurus Organisasi tempat Anda terdaftar atau bertransaksi, sesuai hak akses masing-masing.",
    "Publik, hanya untuk direktori yang disediakan Organisasi. Nomor telepon dan email tampil hanya bila Anda memilih menampilkannya. NIK tidak pernah ditampilkan.",
    "Pengelola, sejauh diperlukan untuk menjalankan, mengamankan, dan membantu layanan. Dokumen pendaftaran Organisasi hanya dibuka pengelola yang berwenang.",
    "Aparat atau lembaga berwenang bila diwajibkan oleh hukum.",
  ], "Kami tidak menjual data pribadi." ] },
  { title: "5. Pihak ketiga dan transfer ke luar negeri", body: [
    "Sebagian layanan memakai penyedia lain yang memproses data seperlunya:",
    [
      "Pengiriman email (penyedia email platform, atau yang dipasang Organisasi).",
      "WhatsApp, untuk Organisasi yang mengaktifkan pemberitahuan WhatsApp.",
      "Google, untuk masuk dengan Google dan peta.",
      "Cloudflare, untuk perlindungan jaringan dan pemeriksaan anti-robot.",
      "Layanan ongkos kirim, untuk pesanan yang dikirim.",
      "Alat analisis atau iklan (misalnya Google Analytics atau Meta Pixel) bila dipasang Organisasi di website publiknya.",
      "Google Analytics dan Tag Manager pada halaman situs Jalakarta sendiri, untuk mengukur kunjungan.",
    ],
    "Sebagian penyedia berada di luar Indonesia. Kami memakai penyedia yang menerapkan pelindungan data yang memadai.",
  ] },
  { title: "6. Cookie", body: [
    "Kami memakai cookie yang diperlukan untuk menjaga sesi masuk, keranjang belanja, dan keamanan. Halaman situs Jalakarta dan website Organisasi dapat memasang cookie analisis atau iklan masing-masing. Anda dapat menghapus atau menolak cookie lewat peramban, dengan akibat sebagian fitur tidak berjalan.",
  ] },
  { title: "7. Keamanan", body: [
    "Kata sandi disimpan dalam bentuk hash, NIK dienkripsi, data tiap Organisasi dipisahkan, akses dibatasi menurut peran, sambungan memakai HTTPS, dan cadangan dibuat berkala. Tidak ada sistem yang sepenuhnya aman.",
    "Bila terjadi kegagalan pelindungan data pribadi, kami memberi tahu pemilik data dan lembaga berwenang secara tertulis paling lambat 3 x 24 jam sesuai undang-undang.",
  ] },
  { title: "8. Lama penyimpanan", body: [[
    "Data akun: selama akun aktif.",
    "Catatan transaksi, keuangan, dan surat resmi: selama diwajibkan peraturan atau diperlukan Organisasi sebagai arsip.",
    "Dokumen pendaftaran Organisasi: selama Organisasi terdaftar; untuk pengajuan yang ditolak, dihapus atas permintaan.",
    "Cadangan sistem: sekitar 30 hari, lalu terhapus dengan sendirinya.",
  ]] },
  { title: "9. Hak Anda", body: [
    "Sesuai undang-undang, Anda berhak:",
    [
      "mendapat keterangan tentang pemrosesan data Anda dan meminta salinannya;",
      "memperbaiki atau melengkapi data;",
      "meminta penghentian pemrosesan, penghapusan, atau pemusnahan data;",
      "menarik persetujuan, menunda, atau membatasi pemrosesan;",
      "mengajukan keberatan, termasuk atas keputusan yang hanya didasarkan pada pemrosesan otomatis;",
      "memindahkan data, dan menuntut ganti rugi atas pelanggaran.",
    ],
    "Sebagian data dapat diperbarui sendiri di akun Anda. Permintaan lain dikirim ke kontak di bawah; kami menindaklanjuti dalam waktu yang ditetapkan undang-undang, untuk akses dan perbaikan paling lambat 3 x 24 jam. Kami dapat meminta bukti identitas. Untuk data milik Organisasi, permintaan kami teruskan kepada Organisasi tersebut.",
  ] },
  { title: "10. Anak", body: [
    "Data anak di bawah 18 tahun (misalnya santri) hanya diproses dengan persetujuan orang tua atau wali.",
  ] },
  { title: "11. Perubahan", body: [
    "Kebijakan ini dapat diperbarui. Perubahan penting diberitahukan lewat email atau di dalam layanan.",
  ] },
];
