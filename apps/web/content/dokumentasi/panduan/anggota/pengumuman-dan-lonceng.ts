import type { Panduan } from "../../tipe";

export const pengumumanDanLonceng: Panduan = {
  slug: "pengumuman-dan-lonceng",
  judul: "Membaca pengumuman",
  ringkasan: "Lonceng di bagian atas menandai kabar baru dari organisasi.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang yang sudah masuk ke akun.",
  akses: "Anda sudah masuk ke akun.",
  kataKunci: ["notifikasi", "kabar", "berita", "lonceng"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara membaca",
      langkah: [
        {
          judul: "Klik gambar lonceng di bagian atas website.",
          teks: ["Angka merah menunjukkan berapa pengumuman yang belum dibaca."],
          gambar: { berkas: "1-lonceng", alt: "Gambar lonceng dengan angka merah ditandai" },
        },
        {
          judul: "Pilih pengumuman yang ingin dibaca.",
          gambar: { berkas: "2-daftar", alt: "Daftar pengumuman terbaru terbuka di bawah lonceng" },
        },
      ],
    },
    {
      id: "semua",
      judul: "Melihat semua pengumuman",
      gambar: { berkas: "3-semua-pengumuman", alt: "Halaman berisi semua pengumuman" },
    },
  ],
};
