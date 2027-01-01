import type { Panduan } from "../../tipe";

export const pesanWebsite: Panduan = {
  slug: "pesan-website",
  judul: "Membaca pesan dari halaman kontak",
  ringkasan: "Pesan pengunjung masuk ke dashboard, tidak tercecer di email pribadi.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["kotak masuk", "inbox", "formulir kontak", "pertanyaan"],
  bagian: [
    {
      id: "siapkan",
      judul: "Sebelum mulai",
      teks: [
        "Buat dulu halaman dengan bentuk **Kontak**. Caranya ada di [Membuat halaman](membuat-halaman). Formulir pesannya muncul otomatis.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Pengunjung mengisi formulir di halaman kontak.",
          gambar: { berkas: "1-halaman-kontak", alt: "Formulir pesan di halaman kontak" },
        },
        {
          judul: "Buka **Website → Pesan** untuk membacanya.",
          teks: ["Balas lewat email atau nomor yang mereka tulis, lalu klik **Tandai Dibaca**."],
          gambar: { berkas: "2-pesan-masuk", alt: "Pesan masuk di dashboard" },
        },
      ],
    },
  ],
};
