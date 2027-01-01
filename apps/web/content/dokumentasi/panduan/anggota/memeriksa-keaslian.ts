import type { Panduan } from "../../tipe";

export const memeriksaKeaslian: Panduan = {
  slug: "memeriksa-keaslian",
  judul: "Memeriksa keaslian surat",
  ringkasan: "Memastikan surat yang Anda terima benar-benar ditandatangani pengurus.",
  diperbarui: "2027-01-01",
  untuk: "Siapa saja yang menerima surat.",
  akses: "Tidak perlu akun.",
  kataKunci: ["verifikasi", "qr surat", "palsu", "asli"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara memeriksa",
      langkah: [
        {
          judul: "Pindai kode QR di surat dengan kamera HP, lalu buka alamat yang muncul.",
          teks: ["Periksa dulu alamatnya: harus website organisasi itu atau jalakarta.com."],
        },
        {
          judul: "Cocokkan nomor, perihal, tanggal, dan penandatangannya dengan surat di tangan Anda.",
          gambar: { berkas: "1-asli", alt: "Halaman pemeriksaan menampilkan surat yang sah" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Kalau tidak cocok",
      teks: [
        "Kalau datanya berbeda, suratnya mungkin sudah diubah. Kalau halamannya mengatakan tidak ditemukan, jangan dipercaya dulu. Hubungi pengurus organisasi lewat nomor di website resminya.",
      ],
      gambar: { berkas: "2-tidak-dikenal", alt: "Halaman pemeriksaan untuk kode yang tidak dikenal" },
    },
  ],
};
