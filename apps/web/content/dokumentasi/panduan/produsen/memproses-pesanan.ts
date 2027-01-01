import type { Panduan } from "../../tipe";

export const memprosesPesanan: Panduan = {
  slug: "memproses-pesanan",
  judul: "Memproses dan mengirim pesanan",
  ringkasan: "Dari pesanan lunas sampai nomor resi diterima pembeli.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["batch", "label", "resi", "paket", "kirim"],
  bagian: [
    {
      id: "siapkan",
      judul: "Menyiapkan paket",
      langkah: [
        {
          judul: "Buka **Pesanan**. Yang tampil di sini pasti sudah lunas.",
          gambar: { berkas: "1-pesanan-masuk", alt: "Daftar pesanan lunas" },
        },
        {
          judul: "Buka **Pengiriman**, lalu klik **Buat Batch**.",
          teks: ["Batch adalah kelompok paket yang dikirim bersamaan. Satu paket saja juga boleh."],
          gambar: { berkas: "2-buat-batch", alt: "Tombol Buat Batch" },
        },
        {
          judul: "Centang pesanannya, lalu klik **Buat Batch**.",
          teks: ["Batch tidak bisa dihapus, tetapi pesanan di dalamnya bisa dikeluarkan selama belum ada resi."],
          gambar: { berkas: "3-pilih-pesanan", alt: "Memilih pesanan untuk dikirim" },
        },
        {
          judul: "Klik **Cetak Label Batch**.",
          gambar: { berkas: "4-cetak-label", alt: "Batch dengan tombol Cetak Label Batch" },
        },
        {
          judul: "Pilih ukuran kertasnya, lalu tempel labelnya di paket.",
          teks: ["Setelah dicetak, status pesanan menjadi **Dikemas**."],
          gambar: { berkas: "5-pilih-kertas", alt: "Pilihan ukuran kertas label" },
        },
      ],
    },
    {
      id: "resi",
      judul: "Mengisi resi",
      langkah: [
        {
          judul: "Setelah paket diserahkan ke kurir, klik **Input Resi**. Isi nomornya, pilih foto resi, lalu klik **Kirim**.",
          teks: ["Foto resi wajib ada. Pastikan nomornya terbaca. Dari HP, geser tabelnya ke samping untuk menemukan tombolnya."],
          gambar: { berkas: "6-isi-resi", alt: "Mengisi nomor dan foto resi" },
        },
        {
          judul: "Statusnya berubah menjadi **Dikirim**.",
          teks: ["Salah ketik? Klik **Ubah Resi**."],
          gambar: { berkas: "7-terkirim", alt: "Pesanan yang sudah dikirim" },
        },
      ],
    },
    {
      id: "status",
      judul: "Arti status",
      tabel: {
        kepala: ["Status", "Artinya"],
        baris: [
          ["Menunggu", "Sudah lunas, belum disiapkan"],
          ["Diproses", "Sudah masuk batch"],
          ["Dikemas", "Label sudah dicetak, belum ada resi"],
          ["Dikirim", "Resi sudah diisi"],
          ["Diterima", "Pembeli sudah menerima barang"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Pesanan tidak muncul saat membuat batch", solusi: "Pesanan itu sudah masuk batch lain. Periksa di daftar **Pengiriman**." },
        { masalah: "Tombol Input Resi belum ada", solusi: "Cetak labelnya dulu, atau klik **Tandai Dikemas**." },
      ],
    },
  ],
};
