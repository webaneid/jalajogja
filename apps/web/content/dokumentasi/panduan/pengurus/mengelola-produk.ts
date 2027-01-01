import type { Panduan } from "../../tipe";

export const mengelolaProduk: Panduan = {
  slug: "mengelola-produk",
  judul: "Menambah produk",
  ringkasan: "Memasukkan barang ke toko, dari nama sampai tampil di website.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola toko.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["barang", "jualan", "harga", "stok", "katalog"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Toko → Produk**, lalu klik **Produk Baru**.",
          gambar: { berkas: "1-produk-baru", alt: "Tombol Produk Baru" },
        },
        {
          judul: "Isi nama dan deskripsinya.",
          gambar: { berkas: "2-nama-dan-deskripsi", alt: "Nama dan deskripsi produk" },
        },
        {
          judul: "Isi harga, stok, dan berat.",
          teks: ["Berat dipakai untuk menghitung ongkos kirim, jadi isi dengan benar."],
          gambar: { berkas: "3-harga-dan-stok", alt: "Harga, stok, dan berat produk" },
        },
        {
          judul: "Klik **Tambah Gambar**.",
          teks: ["Gambar pertama menjadi gambar utama."],
          gambar: { berkas: "4-gambar", alt: "Gambar produk" },
        },
        {
          judul: "Pilih kategori, ubah status menjadi **Aktif**, lalu simpan.",
          gambar: { berkas: "5-aktif-dan-simpan", alt: "Kategori, status Aktif, dan tombol simpan" },
        },
        {
          judul: "Produk muncul di daftar.",
          gambar: { berkas: "6-daftar-produk", alt: "Produk baru di daftar" },
        },
        {
          judul: "Lihat hasilnya di website.",
          gambar: { berkas: "7-di-website", alt: "Halaman produk yang dilihat pembeli" },
        },
      ],
    },
    {
      id: "harga",
      judul: "Tiga macam harga",
      teks: [
        "Contoh pada gambar: modal Rp35.000, dijual Rp60.000, dan anggota cukup membayar Rp50.000.",
      ],
      tabel: {
        kepala: ["Harga", "Artinya", "Dilihat pembeli?"],
        baris: [
          ["Harga Dasar", "Modal Anda", "Tidak pernah"],
          ["Harga Publik", "Harga jual untuk semua orang", "Ya"],
          ["Harga Anggota", "Harga khusus anggota yang sudah masuk. Boleh dikosongkan.", "Ya"],
        ],
      },
    },
    {
      id: "lanjut",
      judul: "Produk dengan ukuran atau warna",
      teks: [
        "Lihat [Produk dengan pilihan ukuran atau warna](produk-bervariasi).",
      ],
    },
  ],
};
