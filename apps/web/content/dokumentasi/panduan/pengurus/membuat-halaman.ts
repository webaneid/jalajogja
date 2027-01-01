import type { Panduan } from "../../tipe";

export const membuatHalaman: Panduan = {
  slug: "membuat-halaman",
  judul: "Membuat halaman",
  ringkasan: "Untuk isi yang jarang berubah, seperti sejarah, visi misi, atau kontak.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["page", "tentang kami", "profil", "kontak", "linktree"],
  bagian: [
    {
      id: "beda",
      judul: "Halaman atau artikel?",
      teks: [
        "Artikel punya tanggal dan tampil berurutan. Halaman berdiri sendiri, dan biasanya dipasang di menu.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Halaman**, lalu klik **Halaman Baru**.",
          gambar: { berkas: "1-halaman-baru", alt: "Tombol Halaman Baru" },
        },
        {
          judul: "Tulis judul dan isinya.",
          gambar: { berkas: "2-judul-dan-isi", alt: "Judul dan isi halaman" },
        },
        {
          judul: "Pilih bentuknya di **Template Halaman**, lalu klik **Publikasikan**.",
          teks: ["Pilih bentuk sebelum menulis panjang, karena mengganti bentuk akan menghapus isinya."],
          gambar: { berkas: "3-terbitkan", alt: "Pilihan template dan tombol Publikasikan" },
        },
        {
          judul: "Halaman muncul di daftar.",
          gambar: { berkas: "4-daftar-halaman", alt: "Daftar halaman" },
        },
        {
          judul: "Begini tampilannya di website.",
          teks: ["Supaya mudah ditemukan, [pasang di menu](menu-website)."],
          gambar: { berkas: "5-di-website", alt: "Halaman yang tampil di website" },
        },
      ],
    },
    {
      id: "template",
      judul: "Pilihan bentuk halaman",
      tabel: {
        kepala: ["Bentuk", "Cocok untuk"],
        baris: [
          ["Default (Artikel)", "Tulisan biasa"],
          ["Tentang Kami", "Profil organisasi"],
          ["Landing Page", "Halaman depan yang tersusun dari beberapa bagian"],
          ["Kontak", "Alamat, nomor, dan formulir pesan"],
          ["Linktree", "Kumpulan tautan untuk bio Instagram"],
        ],
      },
    },
  ],
};
