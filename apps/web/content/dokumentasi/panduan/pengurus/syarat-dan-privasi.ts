import type { Panduan } from "../../tipe";

export const syaratDanPrivasi: Panduan = {
  slug: "syarat-dan-privasi",
  judul: "Membuat halaman syarat dan privasi",
  ringkasan: "Dua halaman yang sebaiknya ada sebelum website menerima pendaftaran dan pembayaran.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["syarat dan ketentuan", "kebijakan privasi", "terms", "privacy", "legal"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Halaman**, lalu klik **Syarat dan Ketentuan**.",
          gambar: { berkas: "1-belum-dibuat", alt: "Kartu Syarat dan Ketentuan yang belum dibuat" },
        },
        {
          judul: "Tulis isinya, lalu klik **Publikasikan**.",
          teks: ["Tulisan pada gambar hanya contoh. Mintalah pengurus yang paham hukum memeriksa isinya."],
          gambar: { berkas: "2-isi-dan-terbitkan", alt: "Mengisi halaman syarat" },
        },
        {
          judul: "Kartunya berubah menjadi **Terbit**. Ulangi untuk **Kebijakan Privasi**.",
          gambar: { berkas: "3-sudah-terbit", alt: "Syarat dan Ketentuan sudah terbit" },
        },
        {
          judul: "Begini tampilannya di website.",
          gambar: { berkas: "4-di-website", alt: "Halaman syarat di website" },
        },
      ],
    },
    {
      id: "isi",
      judul: "Apa yang sebaiknya ditulis",
      poin: [
        "**Syarat dan Ketentuan**: aturan memakai website, cara pembayaran, dan aturan pengembalian uang.",
        "**Kebijakan Privasi**: data apa yang dikumpulkan, untuk apa, dan siapa yang bisa melihatnya.",
      ],
    },
  ],
};
