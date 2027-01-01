import type { Panduan } from "../../tipe";

export const halamanDepanWebsite: Panduan = {
  slug: "halaman-depan-website",
  judul: "Membuat halaman depan website",
  ringkasan: "Halaman pertama yang dilihat pengunjung. Anda menyusunnya dari bagian-bagian yang sudah jadi.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Website. Memasangnya sebagai beranda dikerjakan pemilik atau ketua.",
  kataKunci: ["beranda", "home", "landing page", "section", "hero"],
  bagian: [
    {
      id: "susun",
      judul: "Menyusun halaman",
      langkah: [
        {
          judul: "Buat halaman baru, lalu pilih **Landing Page** di **Template Halaman**.",
          teks: ["Tiga bagian langsung disiapkan. Klik **Tambah Section** untuk menambah."],
          gambar: { berkas: "1-pilih-landing-page", alt: "Halaman dengan template Landing Page" },
        },
        {
          judul: "Pilih bagian yang ingin ditambahkan.",
          gambar: { berkas: "2-pilihan-section", alt: "Jendela pilihan section" },
        },
        {
          judul: "Seret bagiannya untuk mengatur urutan, lalu klik **Edit** untuk mengisi.",
          gambar: { berkas: "3-susunan-section", alt: "Susunan section dengan tombol Edit" },
        },
        {
          judul: "Isi judul, deskripsi, gambar, dan tombolnya, lalu tutup jendelanya.",
          teks: ["Isian **Tombol Utama** menentukan ke mana pengunjung pergi saat tombol diklik. Jangan biarkan berisi tanda #."],
          gambar: { berkas: "4-isi-section", alt: "Mengisi bagian Hero Banner" },
        },
        {
          judul: "Klik **Publikasikan**.",
        },
      ],
    },
    {
      id: "pasang",
      judul: "Memasangnya sebagai beranda",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan**, pilih halamannya di **Halaman beranda**, lalu klik **Simpan**.",
          gambar: { berkas: "5-jadikan-beranda", alt: "Memilih halaman beranda" },
        },
        {
          judul: "Buka website Anda untuk melihat hasilnya.",
          gambar: { berkas: "6-hasilnya", alt: "Halaman depan website" },
        },
      ],
    },
    {
      id: "bagian",
      judul: "Bagian yang sering dipakai",
      tabel: {
        kepala: ["Bagian", "Isinya"],
        baris: [
          ["Hero Banner", "Judul besar, gambar, dan tombol di paling atas"],
          ["Postingan Terbaru", "Artikel terbaru, terisi sendiri"],
          ["Event Mendatang", "Acara yang akan datang, terisi sendiri"],
          ["Donasi & Infaq", "Penggalangan dana yang sedang berjalan, terisi sendiri"],
          ["Produk Terbaru", "Produk toko, terisi sendiri"],
          ["Statistik", "Angka jumlah anggota, usaha, dan lainnya"],
          ["Info Kontak", "Alamat dan nomor organisasi"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul tulisan \"Website sedang dipersiapkan\"", solusi: "Halaman beranda belum dipilih. Ulangi langkah memasang beranda." },
        { masalah: "Halaman saya tidak ada di pilihan beranda", solusi: "Halamannya masih draft. Klik **Publikasikan** dulu." },
      ],
    },
  ],
};
