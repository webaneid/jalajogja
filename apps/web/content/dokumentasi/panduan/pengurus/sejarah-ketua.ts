import type { Panduan } from "../../tipe";

export const sejarahKetua: Panduan = {
  slug: "sejarah-ketua",
  judul: "Mencatat ketua dari masa ke masa",
  ringkasan: "Memasukkan pengurus lama cukup dengan namanya, lalu menampilkannya di website.",
  diperbarui: "2027-01-01",
  untuk: "Organisasi yang ingin menampilkan sejarah kepengurusannya.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**.",
  kataKunci: ["sejarah", "ketua lama", "mantan ketua", "periode lama", "pengurus lama", "tahun berdiri"],
  bagian: [
    {
      id: "periode-lama",
      judul: "Siapkan periodenya",
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Periode**, isi tahun organisasi berdiri, lalu klik **Simpan**.",
          gambar: { berkas: "1-tahun-berdiri", alt: "Kolom Organisasi berdiri sejak berisi 2014 dengan tombol Simpan ditandai" },
        },
        {
          judul: "Buat periode lamanya kalau belum ada.",
          teks: ["Caranya sama dengan [membuat periode biasa](membuat-periode-kepengurusan), hanya tanggalnya di masa lalu. Statusnya otomatis menjadi **Arsip**."],
        },
      ],
    },
    {
      id: "isi-nama",
      judul: "Isi nama pengurusnya",
      teks: ["Pengurus lama tidak perlu terdaftar sebagai anggota. Cukup nama dan jabatannya."],
      langkah: [
        {
          judul: "Klik **Pengurus** di baris periode lama.",
          gambar: { berkas: "2-periode-lama", alt: "Baris Periode 2023–2025 dengan tautan Pengurus ditandai" },
        },
        {
          judul: "Di bagian **Pengurus lama (nama saja)**, klik **Tambah Nama**.",
          gambar: { berkas: "3-tambah-nama", alt: "Bagian Pengurus lama dengan tombol Tambah Nama ditandai" },
        },
        {
          judul: "Isi nama dan jabatannya, lalu klik **Simpan**.",
          teks: ["Untuk ketuanya, tulis jabatan **Ketua Umum** atau **Ketua**. Hanya jabatan itu yang muncul di halaman sejarah. Foto boleh dikosongkan."],
          gambar: { berkas: "4-isi-nama", alt: "Formulir pengurus lama berisi Zainuddin Ahmad sebagai Ketua Umum dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Halaman **Ketua dari Masa ke Masa** tampil di website organisasi. Alamatnya adalah alamat website Anda ditambah **/susunan-pengurus/sejarah**."],
      gambar: { berkas: "5-halaman-sejarah", alt: "Halaman Ketua dari Masa ke Masa menampilkan Zainuddin Ahmad dan Abdullah Hakim" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Ketuanya tidak muncul di halaman sejarah", solusi: "Periksa tulisan jabatannya. Jabatan seperti \"Ketua 1\" atau \"Wakil Ketua\" tidak dianggap ketua." },
      ],
    },
  ],
};
