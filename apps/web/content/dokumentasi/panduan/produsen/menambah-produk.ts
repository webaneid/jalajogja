import type { Panduan } from "../../tipe";

export const menambahProduk: Panduan = {
  slug: "menambah-produk",
  judul: "Menambah produk",
  ringkasan: "Produk yang ditayangkan langsung muncul di toko organisasi.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["jual barang", "upload produk", "harga", "stok"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Produk**, lalu klik **Tambah Produk**.",
          teks: ["Jumlah produk yang boleh Anda buat ditentukan pengurus. Produk yang diarsipkan tetap dihitung."],
          gambar: { berkas: "1-tambah-produk", alt: "Halaman Produk Saya" },
        },
        {
          judul: "Tulis nama dan penjelasannya.",
          gambar: { berkas: "2-nama-dan-deskripsi", alt: "Nama dan penjelasan produk" },
        },
        {
          judul: "Isi harga jual, harga anggota, stok, dan berat.",
          teks: ["**Harga Dasar** adalah bagian Anda. Angkanya dihitung sendiri dari harga jual dikurangi bagi hasil."],
          gambar: { berkas: "3-harga-dan-stok", alt: "Harga, stok, dan berat produk" },
        },
        {
          judul: "Tambahkan foto.",
          teks: ["Foto persegi dengan latar terang paling mudah dilihat."],
          gambar: { berkas: "4-gambar", alt: "Gambar produk" },
        },
        {
          judul: "Pilih kategorinya, lalu klik **Simpan Draft**.",
          gambar: { berkas: "5-simpan", alt: "Tombol Simpan Draft" },
        },
        {
          judul: "Periksa sekali lagi, lalu klik **Tayangkan**.",
          teks: ["Sebelum ditayangkan, hanya Anda dan pengurus yang bisa melihatnya."],
          gambar: { berkas: "6-tayangkan", alt: "Tombol Tayangkan di halaman produk" },
        },
        {
          judul: "Begini tampilannya di toko.",
          gambar: { berkas: "7-di-website", alt: "Produk di website" },
        },
      ],
    },
    {
      id: "ukuran",
      judul: "Punya beberapa ukuran atau warna?",
      teks: [
        "Ubah jenis produknya menjadi bervariasi. Cara mengisinya sama dengan yang dipakai pengurus: [Produk dengan ukuran atau warna](produk-bervariasi).",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Ada tulisan bagi hasil belum ditetapkan", solusi: "Hubungi pengurus supaya mereka mengisi persentasenya." },
        { masalah: "Produk dibekukan pengurus", solusi: "Produk berhenti dijual sampai pengurus membukanya lagi. Tanyakan alasannya." },
        { masalah: "Ingin berhenti menjual sementara", solusi: "Klik **Arsipkan**. Produk bisa diaktifkan lagi kapan saja." },
      ],
    },
  ],
};
