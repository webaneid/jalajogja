import type { Panduan } from "../../tipe";

export const mengelolaPesanan: Panduan = {
  slug: "mengelola-pesanan",
  judul: "Mengelola pesanan",
  ringkasan: "Melihat pesanan masuk, memeriksa pembayarannya, dan membuat pesanan untuk pembeli yang datang langsung.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola toko.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["order", "pembeli", "transaksi", "invoice", "manual"],
  bagian: [
    {
      id: "masuk",
      judul: "Pesanan dari website",
      langkah: [
        {
          judul: "Buka **Toko → Pesanan**.",
          teks: ["Saring menurut status pembayaran, misalnya **Menunggu Verifikasi** atau **Lunas**."],
          gambar: { berkas: "1-daftar-pesanan", alt: "Daftar pesanan" },
        },
        {
          judul: "Klik nomor pesanan untuk melihat isinya.",
          gambar: { berkas: "2-belum-lunas", alt: "Pesanan yang menunggu verifikasi" },
        },
        {
          judul: "Belum lunas? Klik **Buka Invoice** untuk memeriksa buktinya.",
          teks: ["Pesanan baru bisa diproses setelah lunas. Caranya ada di [Memverifikasi pembayaran](memverifikasi-pembayaran)."],
          gambar: { berkas: "3-buka-invoice", alt: "Tautan Buka Invoice" },
        },
      ],
    },
    {
      id: "manual",
      judul: "Membuat pesanan sendiri",
      teks: [
        "Untuk pembeli yang memesan lewat WhatsApp atau datang langsung.",
      ],
      langkah: [
        {
          judul: "Klik **Buat Pesanan**, lalu ketik nama pembelinya.",
          teks: ["Pilih dari daftar kalau ia anggota, supaya data dan harganya ikut menyesuaikan."],
          gambar: { berkas: "4-pesanan-manual", alt: "Mencari nama pembeli" },
        },
        {
          judul: "Klik **Tambah Produk**, pilih cara pengirimannya, lalu klik **Buat Pesanan**.",
          gambar: { berkas: "5-buat-pesanan", alt: "Produk, pengiriman, dan tombol Buat Pesanan" },
        },
        {
          judul: "Tagihannya langsung dibuat.",
          gambar: { berkas: "6-hasil", alt: "Tagihan dari pesanan manual" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Setelah lunas",
      teks: [
        "Lanjut ke [Mengirim pesanan](mengirim-pesanan).",
      ],
    },
  ],
};
