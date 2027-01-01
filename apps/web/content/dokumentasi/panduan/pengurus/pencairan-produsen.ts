import type { Panduan } from "../../tipe";

export const pencairanProdusen: Panduan = {
  slug: "pencairan-produsen",
  judul: "Membayar hasil penjualan produsen",
  ringkasan: "Memeriksa pengajuan pencairan, mentransfer, dan melampirkan buktinya.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["payout", "transfer", "pencairan", "refund", "hutang"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Toko → Pencairan**.",
          gambar: { berkas: "1-daftar-pencairan", alt: "Daftar pengajuan pencairan" },
        },
        {
          judul: "Buka pengajuannya, lalu periksa rekening dan rinciannya.",
          teks: ["Jumlahnya sudah dipotong bagi hasil organisasi."],
          gambar: { berkas: "2-periksa-rincian", alt: "Rekening tujuan dan rincian per pesanan" },
        },
        {
          judul: "Klik **Setujui pengajuan**.",
          gambar: { berkas: "3-setujui", alt: "Tombol Setujui pengajuan" },
        },
        {
          judul: "Transfer uangnya lewat bank Anda, isi biaya transfer, unggah buktinya, lalu klik **Catat transfer & selesaikan**.",
          teks: ["Jalakarta tidak mengirim uang. Biaya transfer ditanggung produsen dan dipotong dari jumlahnya."],
          gambar: { berkas: "4-catat-transfer", alt: "Biaya transfer dan bukti transfer" },
        },
        {
          judul: "Selesai. Produsen bisa melihat buktinya.",
          gambar: { berkas: "5-selesai", alt: "Pencairan yang sudah ditransfer" },
        },
      ],
    },
    {
      id: "masalah-barang",
      judul: "Kalau ada pesanan bermasalah",
      teks: [
        "Klik **Pengiriman, refund & hutang** di halaman Pencairan.",
      ],
      poin: [
        "**Tahan**: pesanan itu tidak bisa dicairkan dulu.",
        "**Refund**: uang dikembalikan ke pembeli. Kalau sudah terlanjur dicairkan, jumlahnya menjadi hutang produsen dan dipotong dari pencairan berikutnya.",
      ],
      gambar: { berkas: "6-tahan-atau-refund", alt: "Tombol Tahan dan Refund per pesanan" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul garis kuning \"Anda hanya bisa melihat modul ini\"", solusi: "Itu tentang menu Toko secara umum. Bendahara tetap bisa menyetujui dan mencatat pencairan di halaman ini." },
      ],
    },
  ],
};
