import type { Panduan } from "../../tipe";

export const mengesahkanProgramKerja: Panduan = {
  slug: "mengesahkan-program-kerja",
  judul: "Mengesahkan program kerja",
  ringkasan: "Menyetujui rencana divisi, atau mengembalikannya dengan catatan.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan pimpinan divisi induk.",
  akses: "Ketua, atau atasan dari divisi yang mengajukan.",
  kataKunci: ["setujui proker", "ACC", "kembalikan", "revisi"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Program Kerja**. Yang menunggu keputusan berstatus **Diajukan**.",
          teks: ["Angka di sebelah menu menunjukkan berapa program yang menunggu Anda."],
          gambar: { berkas: "1-daftar-program", alt: "Daftar program dengan status Diajukan" },
        },
        {
          judul: "Klik programnya, baca rencananya, lalu klik **Sahkan**.",
          teks: ["Ada yang perlu diperbaiki? Tulis catatannya, lalu klik **Kembalikan**. Catatan itu wajib diisi."],
          gambar: { berkas: "2-periksa-dan-sahkan", alt: "Tombol Sahkan dan Kembalikan" },
        },
        {
          judul: "Program berstatus **Disahkan**.",
          gambar: { berkas: "3-disahkan", alt: "Program yang sudah disahkan" },
        },
        {
          judul: "Semua keputusan tercatat di **Riwayat**.",
          gambar: { berkas: "4-riwayat", alt: "Riwayat pengajuan dan pengesahan" },
        },
      ],
    },
    {
      id: "sekaligus",
      judul: "Mengesahkan sekaligus",
      teks: [
        "Sudah dibahas di rapat kerja? Klik **Sahkan semua yang diajukan** di atas daftar.",
      ],
    },
    {
      id: "revisi",
      judul: "Mengubah program yang sudah disahkan",
      teks: [
        "Tulis alasannya di kotak **Program sudah disahkan**, lalu klik **Buka revisi**. Setelah itu divisi bisa mengubahnya dan mengajukan lagi.",
      ],
    },
    {
      id: "cetak",
      judul: "Mencetak daftar program",
      teks: [
        "Klik **Cetak PDF** di atas daftar program.",
      ],
    },
  ],
};
