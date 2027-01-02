import type { Panduan } from "../../tipe";

export const membuatPengumuman: Panduan = {
  slug: "membuat-pengumuman",
  judul: "Membuat pengumuman",
  ringkasan: "Sampaikan kabar penting lewat lonceng di website, atau lewat jendela yang langsung muncul.",
  diperbarui: "2027-01-02",
  untuk: "Ketua dan pengurus yang ditugasi.",
  akses: "Ketua, atau pengurus dengan akses ke Pengumuman.",
  kataKunci: ["notifikasi", "lonceng", "popup", "urgent", "kabar"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengumuman**, lalu klik **Pengumuman Baru**.",
          gambar: { berkas: "1-pengumuman-baru", alt: "Daftar pengumuman" },
        },
        {
          judul: "Tulis judul dan isinya.",
          gambar: { berkas: "2-judul-dan-isi", alt: "Judul dan isi pengumuman" },
        },
        {
          judul: "Pilih sasaran dan urgensinya, lalu klik **Publikasikan**.",
          teks: ["Isi **Berlaku Sampai** supaya pengumuman berhenti tampil sendiri."],
          gambar: { berkas: "3-sasaran-dan-urgensi", alt: "Sasaran, urgensi, dan batas waktu" },
        },
        {
          judul: "Pengumuman masuk ke daftar.",
          gambar: { berkas: "4-daftar-pengumuman", alt: "Daftar pengumuman setelah terbit" },
        },
        {
          judul: "Pengumuman **Urgent** langsung muncul di layar pengunjung.",
          gambar: { berkas: "5-di-website", alt: "Pengumuman penting yang muncul di website" },
        },
      ],
    },
    {
      id: "pilihan",
      judul: "Memilih sasaran dan urgensi",
      teks: [
        "Pakai **Urgent** hanya untuk hal yang benar-benar penting, supaya tetap diperhatikan.",
      ],
      tabel: {
        kepala: ["Pilihan", "Hasilnya"],
        baris: [
          ["Khusus anggota", "Hanya terlihat oleh anggota yang sudah masuk"],
          ["Publik", "Terlihat oleh siapa saja"],
          ["Biasa", "Muncul di lonceng dan halaman pengumuman"],
          ["Urgent", "Muncul sebagai jendela saat website dibuka"],
        ],
      },
    },
    {
      id: "masuk",
      judul: "Pemberitahuan dari organisasi lain",
      teks: [
        "Lonceng di dashboard memuat kabar dari Jalakarta, IKPM Pusat, dan organisasi lain, misalnya event atau dokumen kiriman. Semuanya terkumpul di halaman **Pengumuman Masuk**.",
      ],
    },
    {
      id: "untuk-organisasi",
      judul: "Khusus IKPM Pusat: pengumuman ke pengurus organisasi",
      poin: [
        "Saat membuat pengumuman, pilih sasaran **Organisasi (pengurus)**, lalu pilih semua organisasi, satu jenis, atau beberapa.",
        "Pengumuman ini hanya muncul di dashboard pengurus, tidak di website. Bisa dibuat oleh Ketua, Sekretaris, atau owner.",
      ],
    },
  ],
};
