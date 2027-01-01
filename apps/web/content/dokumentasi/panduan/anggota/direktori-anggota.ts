import type { Panduan } from "../../tipe";

export const direktoriAnggota: Panduan = {
  slug: "direktori-anggota",
  judul: "Mencari anggota, usaha, dan pesantren",
  ringkasan: "Direktori terbuka untuk siapa saja, tanpa perlu masuk ke akun.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang.",
  akses: "Tidak perlu akun.",
  kataKunci: ["cari orang", "direktori", "alumni", "jasa", "usaha alumni"],
  bagian: [
    {
      id: "anggota",
      judul: "Mencari anggota",
      langkah: [
        {
          judul: "Buka **Anggota** di menu website, lalu ketik nama atau pakai pilihan saringannya.",
          gambar: { berkas: "1-anggota", alt: "Halaman direktori anggota dengan kotak pencarian" },
        },
        {
          judul: "Klik kartunya untuk melihat keterangan lengkap.",
          gambar: { berkas: "2-detail-anggota", alt: "Keterangan anggota setelah kartunya diklik" },
        },
      ],
    },
    {
      id: "usaha",
      judul: "Mencari usaha",
      langkah: [
        {
          judul: "Buka **Usaha**, lalu cari nama atau bidangnya.",
          gambar: { berkas: "3-usaha", alt: "Halaman direktori usaha anggota" },
        },
        {
          judul: "Klik salah satu usaha untuk membaca profil dan cara menghubunginya.",
          gambar: { berkas: "4-detail-usaha", alt: "Profil dan deskripsi satu usaha" },
        },
      ],
    },
    {
      id: "lain",
      judul: "Profesional dan pesantren",
      teks: [
        "Direktori profesional berisi anggota yang membuka jasa, misalnya dokter dan konsultan.",
      ],
      gambar: { berkas: "5-profesional", alt: "Halaman direktori profesional" },
    },
    {
      id: "pesantren",
      judul: "Mencari pesantren",
      gambar: { berkas: "6-pesantren", alt: "Halaman direktori pesantren" },
    },
    {
      id: "kontak",
      judul: "Kenapa nomornya tidak ada?",
      teks: [
        "Nomor HP dan email hanya tampil kalau pemiliknya mengizinkan. Kalau tidak ada, hubungi pengurus organisasi dan minta disambungkan.",
      ],
    },
  ],
};
