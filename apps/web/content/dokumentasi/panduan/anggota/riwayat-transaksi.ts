import type { Panduan } from "../../tipe";

export const riwayatTransaksi: Panduan = {
  slug: "riwayat-transaksi",
  judul: "Melihat pesanan dan melacak kiriman",
  ringkasan: "Semua tagihan Anda ada di satu halaman.",
  diperbarui: "2027-01-01",
  untuk: "Semua pemilik akun.",
  akses: "Anda sudah masuk ke akun.",
  kataKunci: ["riwayat", "pesanan saya", "resi", "lacak", "paket", "barang diterima"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara melihat",
      langkah: [
        {
          judul: "Di halaman akun, buka **Transaksi**.",
          teks: ["Yang belum dibayar bertanda **Belum Dibayar**. Klik **Detail** untuk membuka tagihannya."],
          gambar: { berkas: "1-belum-dibayar", alt: "Riwayat pesanan dengan satu pesanan belum dibayar" },
        },
        {
          judul: "Setelah barang dikirim, nomor resi muncul. Klik **Lacak Kiriman** untuk melihat posisinya.",
          gambar: { berkas: "2-dikirim", alt: "Pesanan dalam pengiriman dengan nomor resi dan tombol Konfirmasi Sudah Diterima ditandai" },
        },
        {
          judul: "Barang sudah sampai? Periksa isinya, lalu klik **Konfirmasi Sudah Diterima**.",
          gambar: { berkas: "3-diterima", alt: "Pesanan bertanda Sudah Diterima" },
        },
      ],
    },
    {
      id: "arti",
      judul: "Arti tandanya",
      tabel: {
        kepala: ["Tanda", "Artinya"],
        baris: [
          ["Menunggu Diproses", "Penjual belum mulai menyiapkan"],
          ["Dalam Pengiriman", "Sudah di tangan kurir"],
          ["Sudah Diterima", "Selesai"],
        ],
      },
    },
    {
      id: "tamu",
      judul: "Saya belanja tanpa akun",
      teks: [
        "Simpan alamat halaman tagihan Anda. Lain kali, [buat akun](daftar-akun-umum) dulu supaya semuanya tercatat.",
      ],
    },
  ],
};
