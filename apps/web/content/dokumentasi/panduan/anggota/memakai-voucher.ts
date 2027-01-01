import type { Panduan } from "../../tipe";

export const memakaiVoucher: Panduan = {
  slug: "memakai-voucher",
  judul: "Memakai kode voucher",
  ringkasan: "Potongan harga dengan memasukkan kode saat checkout.",
  diperbarui: "2027-01-01",
  untuk: "Pembeli yang punya kode voucher.",
  akses: "Ada barang di keranjang.",
  kataKunci: ["diskon", "kode promo", "potongan", "kupon"],
  bagian: [
    {
      id: "langkah",
      judul: "Caranya",
      langkah: [
        {
          judul: "Di halaman checkout, ketik kode pada **Punya Kode Voucher?**, lalu klik **Terapkan**.",
          gambar: { berkas: "1-isi-kode", alt: "Kode HEMAT10 terisi dengan tombol Terapkan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Potongannya langsung terlihat di ringkasan. Salah kode? Klik **Hapus**, lalu masukkan yang lain.",
        "Pastikan potongan sudah terlihat **sebelum** Anda membuat tagihan.",
      ],
      gambar: { berkas: "2-terpakai", alt: "Voucher HEMAT10 terpakai dan total berkurang" },
    },
    {
      id: "masalah",
      judul: "Kode ditolak?",
      poin: [
        "Periksa ejaan dan masa berlakunya.",
        "Sebagian kode hanya untuk barang tertentu atau belanja minimal tertentu.",
        "Sebagian kode punya batas jumlah pemakaian.",
      ],
    },
  ],
};
