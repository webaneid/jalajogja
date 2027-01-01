import type { Panduan } from "../../tipe";

export const mengenalPortal: Panduan = {
  slug: "mengenal-portal",
  judul: "Mengenal portal produsen",
  ringkasan: "Semua urusan jualan Anda ada di sini: produk, pesanan, pengiriman, dan uang.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["dashboard produsen", "menu", "masuk portal"],
  bagian: [
    {
      id: "masuk",
      judul: "Cara membukanya",
      langkah: [
        {
          judul: "Masuk ke akun anggota Anda di website organisasi, lalu klik **Produsen**.",
          gambar: { berkas: "1-dari-akun", alt: "Akun anggota yang punya akses ke portal produsen" },
        },
        {
          judul: "Dashboard menampilkan saldo dan penjualan 30 hari terakhir.",
          gambar: { berkas: "2-dashboard", alt: "Dashboard portal produsen" },
        },
        {
          judul: "Lihat bagian **Perlu tindakan** setiap hari.",
          teks: ["Kalau tertulis semua beres, tidak ada yang harus dikerjakan."],
          gambar: { berkas: "3-perlu-tindakan", alt: "Daftar pekerjaan yang menunggu" },
        },
      ],
    },
    {
      id: "menu",
      judul: "Isi setiap menu",
      teks: [
        "Dari HP, menu dibuka lewat tombol tiga garis di atas.",
      ],
      tabel: {
        kepala: ["Menu", "Gunanya"],
        baris: [
          ["Produk", "Menambah dan mengubah produk"],
          ["Pesanan", "Melihat pesanan yang sudah lunas"],
          ["Pengiriman", "Menyiapkan paket, mencetak label, mengisi resi"],
          ["Saldo", "Hak Anda dari setiap pesanan"],
          ["Pencairan", "Meminta uangnya ditransfer"],
          ["Voucher", "Membuat potongan harga sendiri"],
          ["Profil", "Gudang dan kurir"],
          ["Syarat", "Syarat yang sudah ditandatangani"],
        ],
      },
    },
  ],
};
