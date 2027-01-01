import type { Panduan } from "../../tipe";

export const menuWebsite: Panduan = {
  slug: "menu-website",
  judul: "Mengatur menu website",
  ringkasan: "Menambah, mengurutkan, dan menyusun menu di bagian atas website.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["navigasi", "submenu", "menu turun", "link"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan → Menu**, lalu klik **Tambah Item Menu**.",
          gambar: { berkas: "1-daftar-menu", alt: "Daftar menu website" },
        },
        {
          judul: "Tulis namanya, lalu pilih halaman tujuannya.",
          teks: ["Ketik beberapa huruf untuk mencari halaman. Alamat website lain juga bisa ditempel di sini."],
          gambar: { berkas: "2-isi-item-menu", alt: "Mengisi nama dan tujuan menu" },
        },
        {
          judul: "Mau menjadikannya menu turunan? Klik **Jadikan submenu**.",
          teks: ["Item itu masuk ke bawah item di atasnya. Klik **Keluarkan** untuk mengembalikan."],
          gambar: { berkas: "3-jadikan-submenu", alt: "Item menu yang dijadikan submenu" },
        },
        {
          judul: "Klik **Simpan menu**.",
          gambar: { berkas: "4-simpan-menu", alt: "Tombol Simpan menu" },
        },
        {
          judul: "Lihat hasilnya di website.",
          teks: ["Di HP, pengunjung membuka menu lewat **Lainnya** di bawah layar."],
          gambar: { berkas: "5-hasilnya", alt: "Menu website setelah diubah" },
        },
      ],
    },
    {
      id: "urutan",
      judul: "Mengubah urutan",
      teks: [
        "Seret item ke atas atau ke bawah. Dari HP, lebih mudah memakai tombol **Naik** dan **Turun** di dalam setiap item.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Submenu tidak bisa diturunkan lagi", solusi: "Menu hanya sampai dua tingkat." },
        { masalah: "Menu belum berubah di website", solusi: "Pastikan sudah klik **Simpan menu**, lalu muat ulang halaman website." },
      ],
    },
  ],
};
