import type { Panduan } from "../../tipe";

export const berbelanja: Panduan = {
  slug: "berbelanja",
  judul: "Membeli produk dan dikirim ke rumah",
  ringkasan: "Dari memilih barang sampai tagihan jadi.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang. Harga anggota hanya berlaku kalau Anda masuk ke akun.",
  akses: "Boleh tanpa akun, tetapi masuk dulu lebih mudah karena data Anda terisi otomatis.",
  kataKunci: ["beli", "toko", "keranjang", "checkout", "ongkir", "kurir", "pesan"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara membeli",
      langkah: [
        {
          judul: "Buka **Produk**, lalu klik barang yang Anda mau.",
          gambar: { berkas: "1-daftar-produk", alt: "Halaman produk dengan kotak pencarian dan pilihan kategori" },
        },
        {
          judul: "Pilih ukuran atau jenisnya kalau ada, atur jumlahnya, lalu klik **Beli Sekarang**.",
          gambar: { berkas: "2-pilih-produk", alt: "Halaman kaus dengan ukuran L terpilih dan tombol Beli Sekarang ditandai" },
        },
        {
          judul: "Buka keranjang, periksa isinya, lalu klik **Konfirmasi Detail**.",
          teks: ["Masih mau belanja? Klik **Tambah Produk Lain** dulu."],
          gambar: { berkas: "3-keranjang", alt: "Keranjang berisi satu kaus dengan tombol Konfirmasi Detail ditandai" },
        },
        {
          judul: "Periksa nama, nomor HP, dan email, lalu klik **Lanjut — Atur Pengiriman**.",
          teks: ["Tagihan dan kabar pesanan dikirim ke kontak ini."],
          gambar: { berkas: "4-data-pemesan", alt: "Halaman checkout berisi data pemesan" },
        },
        {
          judul: "Pilih **Kirim via Kurir** dan alamat tujuannya, lalu lanjutkan.",
          teks: ["Belum punya alamat? Klik **Tambah alamat baru**. Ingin mengambil sendiri? Lihat [Mengambil pesanan sendiri](ambil-sendiri)."],
          gambar: { berkas: "5-pengiriman", alt: "Pilihan Kirim via Kurir dengan alamat Rumah terpilih" },
        },
        {
          judul: "Pilih kurir.",
          teks: ["Yang termurah ada di atas. Perhatikan juga perkiraan harinya."],
          gambar: { berkas: "6-pilih-kurir", alt: "Daftar kurir beserta ongkos kirimnya" },
        },
        {
          judul: "Periksa totalnya, lalu klik **Buat Invoice**.",
          gambar: { berkas: "7-buat-invoice", alt: "Ringkasan pesanan dengan tombol Buat Invoice ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Tagihan jadi, tetapi barang belum diproses sebelum dibayar. Lanjut ke [Membayar dan mengirim bukti](konfirmasi-pembayaran).",
      ],
      gambar: { berkas: "8-tagihan", alt: "Halaman tagihan dengan tanda Menunggu Pembayaran" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Harga yang muncul bukan harga anggota", solusi: "Masuk ke akun anggota dulu, lalu buka lagi produknya." },
        { masalah: "Kurirnya tidak muncul", solusi: "Periksa lagi kelurahan pada alamat Anda, pastikan dipilih dari daftar." },
        { masalah: "Diminta kode saat memakai nomor HP", solusi: "Nomor itu sudah tercatat: punya akun, ada di data anggota, atau pernah memesan. Masukkan kode yang dikirim lewat WhatsApp atau email, atau masuk ke akun dulu." },
      ],
    },
  ],
};
