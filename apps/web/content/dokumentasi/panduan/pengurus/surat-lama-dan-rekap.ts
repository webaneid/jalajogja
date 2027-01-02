import type { Panduan } from "../../tipe";

export const suratLamaDanRekap: Panduan = {
  slug: "surat-lama-dan-rekap",
  judul: "Memasukkan surat lama dan melihat rekap",
  ringkasan: "Surat sebelum memakai Jalakarta tetap bisa ikut terhitung.",
  diperbarui: "2027-01-02",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["arsip lama", "data lama", "statistik surat", "laporan surat"],
  bagian: [
    {
      id: "lama",
      judul: "Memasukkan surat lama",
      langkah: [
        {
          judul: "Di **Surat Keluar** klik **Unggah Surat**; di **Surat Masuk** klik **Catat Surat Lama**.",
          gambar: { berkas: "1-catat-surat-lama", alt: "Tombol Unggah Surat" },
        },
        {
          judul: "Isi data sesuai surat aslinya, lalu klik **Simpan Surat** (surat masuk: **Simpan Data Lama**).",
          teks: ["Nomor ditulis persis seperti di surat. Scan-nya boleh diunggah belakangan."],
          gambar: { berkas: "2-isi-data", alt: "Formulir unggah surat keluar" },
        },
      ],
    },
    {
      id: "kirim",
      judul: "Mengirim surat ke organisasi lain",
      teks: [
        "Surat keluar yang berkasnya sudah diunggah, atau yang diketik di aplikasi dan sudah dibuat PDF-nya, bisa dikirim langsung ke organisasi lain atau IKPM Pusat.",
        "Saat mengisi **Kepada**, pilih nama organisasinya dari daftar **Organisasi di Jalakarta** (tidak perlu membuat kontak). Setelah disimpan, buka suratnya: di bagian **Kirim ke Organisasi** tujuan itu sudah terpilih. Tambah tujuan lain bila perlu, lalu klik **Kirim**. Di tempat yang sama terlihat siapa yang sudah menerima.",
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
