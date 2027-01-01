import type { Panduan } from "../../tipe";

export const produkBervariasi: Panduan = {
  slug: "produk-bervariasi",
  judul: "Produk dengan pilihan ukuran atau warna",
  ringkasan: "Satu produk, banyak pilihan, dengan stok dan harga masing-masing.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola toko.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["variasi", "ukuran", "warna", "size", "varian"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      teks: [
        "Buat produknya dulu seperti biasa dan simpan. Lihat [Menambah produk](mengelola-produk).",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka produknya, lalu pilih **Produk Variasi**.",
          gambar: { berkas: "1-produk-variasi", alt: "Pilihan Produk Variasi" },
        },
        {
          judul: "Tulis nama pilihannya, misalnya **Ukuran**, klik **Tambah**, lalu isi nilainya satu per satu. Setelah itu klik **Generate Variasi dari Atribut**.",
          teks: ["Tekan Enter setelah setiap nilai, misalnya M lalu Enter, L lalu Enter."],
          gambar: { berkas: "2-atribut", alt: "Atribut Ukuran dengan nilai M dan L" },
        },
        {
          judul: "Klik ikon pensil di setiap variasi, lalu isi stoknya.",
          teks: ["Harga dan berat yang dikosongkan mengikuti produk utama."],
          gambar: { berkas: "3-isi-variasi", alt: "Mengisi stok satu variasi" },
        },
        {
          judul: "Periksa daftarnya, ubah status menjadi **Aktif**, lalu simpan.",
          gambar: { berkas: "4-daftar-variasi", alt: "Daftar variasi produk" },
        },
        {
          judul: "Pembeli sekarang bisa memilih ukurannya.",
          gambar: { berkas: "5-di-website", alt: "Pilihan ukuran di website" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Produk tertulis habis padahal stok utama diisi", solusi: "Pada produk bervariasi, stok utama tidak dipakai. Yang dihitung hanya stok setiap variasi, dan variasi yang kosong dianggap 0." },
      ],
    },
  ],
};
