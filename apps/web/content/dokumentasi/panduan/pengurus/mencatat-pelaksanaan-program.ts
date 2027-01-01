import type { Panduan } from "../../tipe";

export const mencatatPelaksanaanProgram: Panduan = {
  slug: "mencatat-pelaksanaan-program",
  judul: "Mencatat pelaksanaan program kerja",
  ringkasan: "Hubungkan kegiatan yang sudah berjalan dengan rencananya, supaya terlihat mana yang sudah terlaksana.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris, atau pengurus yang memegang Laporan Tahunan dan Program Kerja.",
  akses: "Ketua dan Sekretaris.",
  kataKunci: ["realisasi", "laporan kegiatan", "terlaksana", "tautkan"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Laporan Tahunan**, buka tahunnya, klik **Tambah Kegiatan / Rapat**, isi kegiatannya, lalu simpan.",
          teks: ["Pilih Program Pokok yang sama dengan program kerjanya. Cara lengkapnya ada di [Mengisi Laporan Tahunan](mengisi-laporan-tahunan)."],
          gambar: { berkas: "1-catat-kegiatan", alt: "Mengisi kegiatan yang sudah dilaksanakan" },
        },
        {
          judul: "Buka program kerjanya, turun ke **Kegiatan yang Sudah Ada**, lalu pilih kegiatan tadi.",
          gambar: { berkas: "2-tautkan-kegiatan", alt: "Pilihan Tautkan kegiatan" },
        },
        {
          judul: "Kegiatan itu sekarang terhitung sebagai pelaksanaan program.",
          gambar: { berkas: "3-tertaut", alt: "Kegiatan yang sudah tertaut ke program" },
        },
      ],
    },
    {
      id: "lepas",
      judul: "Salah memilih?",
      teks: [
        "Klik **Lepas tautan** di sebelah nama kegiatannya. Kegiatannya sendiri tidak terhapus.",
      ],
    },
  ],
};
