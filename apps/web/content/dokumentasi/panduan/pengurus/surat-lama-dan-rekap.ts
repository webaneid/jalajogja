import type { Panduan } from "../../tipe";

export const suratLamaDanRekap: Panduan = {
  slug: "surat-lama-dan-rekap",
  judul: "Memasukkan surat lama dan melihat rekap",
  ringkasan: "Surat sebelum memakai Jalakarta tetap bisa ikut terhitung.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["arsip lama", "data lama", "statistik surat", "laporan surat"],
  bagian: [
    {
      id: "lama",
      judul: "Memasukkan surat lama",
      langkah: [
        {
          judul: "Buka **Surat Keluar** atau **Surat Masuk**, lalu klik **Catat Surat Lama**.",
          gambar: { berkas: "1-catat-surat-lama", alt: "Tombol Catat Surat Lama" },
        },
        {
          judul: "Isi data sesuai surat aslinya, lalu klik **Simpan Data Lama**.",
          teks: ["Nomor ditulis persis seperti di surat. Scan-nya boleh diunggah belakangan."],
          gambar: { berkas: "2-isi-data", alt: "Formulir surat keluar lama" },
        },
      ],
    },
    {
      id: "rekap",
      judul: "Melihat rekap",
      langkah: [
        {
          judul: "Buka **Surat → Rekap**, lalu pilih tahunnya.",
          teks: ["Surat yang masih Draft tidak dihitung."],
          gambar: { berkas: "3-rekap", alt: "Rekap surat masuk dan keluar tahun 2026" },
        },
        {
          judul: "Turun ke bawah untuk melihat jumlah per jenis dan per instansi.",
          gambar: { berkas: "4-per-jenis", alt: "Rekap per jenis surat dan per instansi" },
        },
      ],
    },
  ],
};
