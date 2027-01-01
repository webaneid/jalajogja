import type { Panduan } from "../../tipe";

export const menulisArtikel: Panduan = {
  slug: "menulis-artikel",
  judul: "Menulis artikel",
  ringkasan: "Berita kegiatan, pengumuman panjang, atau cerita anggota yang tampil di website.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["berita", "post", "posting", "blog", "artikel"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Posts**, lalu klik **Post Baru**.",
          gambar: { berkas: "1-post-baru", alt: "Daftar artikel dengan tombol Post Baru" },
        },
        {
          judul: "Tulis judul, ringkasan, dan isinya.",
          teks: ["Ringkasan tampil di daftar artikel. Satu atau dua kalimat sudah cukup. Alamat artikel dibuat otomatis dari judul."],
          gambar: { berkas: "2-judul-dan-isi", alt: "Judul, ringkasan, dan isi artikel" },
        },
        {
          judul: "Klik **Pilih Gambar Featured** untuk gambar utamanya.",
          teks: ["Pakai gambar mendatar. Gambar ini juga muncul saat artikel dibagikan di WhatsApp."],
          gambar: { berkas: "3-gambar-utama", alt: "Gambar utama artikel sudah dipilih" },
        },
        {
          judul: "Pilih kategori, isi tag kalau perlu, lalu klik **Publikasikan**.",
          teks: ["Belum siap tayang? Klik **Simpan Draft**. Hanya pengurus yang bisa melihat draft."],
          gambar: { berkas: "4-kategori-dan-terbit", alt: "Kategori, tag, dan tombol Publikasikan" },
        },
        {
          judul: "Artikel masuk ke daftar dengan status **Terbit**.",
          gambar: { berkas: "5-daftar-artikel", alt: "Artikel baru di daftar Posts" },
        },
        {
          judul: "Pengunjung langsung bisa membacanya.",
          gambar: { berkas: "6-di-website", alt: "Artikel yang tampil di website" },
        },
      ],
    },
    {
      id: "tips",
      judul: "Yang bisa diatur lagi",
      poin: [
        "**Penulis** dan **Editor** menentukan nama yang tampil di artikel. Kalau dikosongkan, nama Anda yang dipakai.",
        "**Berita Unggulan** menempatkan artikel di bagian unggulan halaman depan.",
        "**Tanggal Terbit** bisa diubah, misalnya saat memasukkan berita lama.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Artikel tidak muncul di website", solusi: "Pastikan statusnya **Terbit**, bukan **Draft**." },
        { masalah: "Ingin menurunkan artikel tanpa menghapus", solusi: "Ubah statusnya menjadi **Arsip**, lalu simpan." },
      ],
    },
  ],
};
