import type { Panduan } from "../../tipe";

export const evaluasiProgramKerja: Panduan = {
  slug: "evaluasi-program-kerja",
  judul: "Mengevaluasi program kerja",
  ringkasan: "Lihat program yang terlambat, catat hasil rapat evaluasi, dan tunda yang belum bisa berjalan.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan pimpinan divisi.",
  akses: "Ketua, Sekretaris, Bendahara, dan pimpinan divisi.",
  kataKunci: ["lewat jadwal", "tunda", "batal", "rapat evaluasi", "realisasi anggaran"],
  bagian: [
    {
      id: "ringkasan",
      judul: "Melihat keadaan semua program",
      langkah: [
        {
          judul: "Buka **Program Kerja**, lalu klik **Evaluasi**.",
          teks: ["Program bertanda **Lewat Jadwal** belum terlaksana sebanyak rencananya. Klik **PDF Evaluasi** untuk bahan rapat."],
          gambar: { berkas: "1-ringkasan", alt: "Ringkasan evaluasi program kerja" },
        },
      ],
    },
    {
      id: "catat",
      judul: "Mencatat hasil rapat evaluasi",
      langkah: [
        {
          judul: "Buka programnya, turun ke **Catatan Evaluasi Rapat**, isi, lalu klik **Tambah catatan**.",
          gambar: { berkas: "2-catatan-rapat", alt: "Mengisi catatan evaluasi dan tindak lanjut" },
        },
        {
          judul: "Catatan tersimpan dengan tanggal rapat dan nama pencatatnya.",
          gambar: { berkas: "3-tersimpan", alt: "Catatan evaluasi yang sudah tersimpan" },
        },
      ],
    },
    {
      id: "tunda",
      judul: "Menunda atau membatalkan",
      teks: [
        "Tulis alasannya, lalu klik **Tunda** atau **Batalkan**. Program yang ditunda bisa dijalankan lagi dengan **Lanjutkan program**.",
      ],
      gambar: { berkas: "4-tunda-atau-batalkan", alt: "Bagian untuk menunda atau membatalkan program" },
    },
  ],
};
