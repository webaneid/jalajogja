import type { Panduan } from "../../tipe";

export const ambilSendiri: Panduan = {
  slug: "ambil-sendiri",
  judul: "Mengambil pesanan sendiri",
  ringkasan: "Tanpa ongkos kirim, barang diambil di tempat penjual.",
  diperbarui: "2027-01-01",
  untuk: "Pembeli yang tinggal dekat.",
  akses: "Ada barang di keranjang.",
  kataKunci: ["pickup", "tanpa ongkir", "ambil di tempat"],
  bagian: [
    {
      id: "langkah",
      judul: "Caranya",
      langkah: [
        {
          judul: "Sampai di langkah pengiriman, pilih **Ambil Sendiri**.",
          teks: ["Alamat pengambilan muncul di bawahnya. Langkah sebelumnya sama dengan [membeli biasa](berbelanja)."],
          gambar: { berkas: "1-ambil-sendiri", alt: "Pilihan Ambil Sendiri ditandai di langkah pengiriman" },
        },
        {
          judul: "Lanjutkan, periksa totalnya, lalu klik **Buat Invoice**.",
          gambar: { berkas: "2-ringkasan", alt: "Ringkasan pesanan tanpa ongkos kirim" },
        },
      ],
    },
    {
      id: "ambil",
      judul: "Kapan diambil?",
      teks: [
        "Bayar dulu, lalu tunggu kabar bahwa pesanan siap. Bawa nomor tagihannya saat mengambil.",
      ],
    },
  ],
};
