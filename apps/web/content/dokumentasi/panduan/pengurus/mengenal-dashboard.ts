import type { Panduan } from "../../tipe";

export const mengenalDashboard: Panduan = {
  slug: "mengenal-dashboard",
  judul: "Mengenal dashboard",
  ringkasan: "Bagian-bagian di layar utama, cara berpindah menu, dan cara keluar.",
  diperbarui: "2027-01-01",
  untuk: "Semua pengurus, terutama yang baru pertama kali masuk.",
  akses: "Semua pengurus. Menu yang terlihat tergantung peran masing-masing.",
  kataKunci: ["menu", "beranda", "tampilan", "keluar", "logout", "navigasi", "ringkasan"],
  bagian: [
    {
      id: "ringkasan",
      judul: "Halaman pertama",
      teks: ["Setelah masuk, Anda melihat ringkasan organisasi: jumlah anggota, saldo kas bulan ini, hal yang perlu ditindaklanjuti, dan acara terdekat. Di bawahnya ada grafik uang masuk dan keluar."],
      gambar: { berkas: "1-ringkasan", alt: "Halaman utama dashboard berisi empat kotak ringkasan dan grafik, dengan menu ditandai" },
    },
    {
      id: "menu",
      judul: "Berpindah menu",
      teks: [
        "Di komputer, menu selalu ada di sebelah kiri. Di HP, ketuk ikon tiga garis di pojok kiri atas.",
        "Beberapa menu punya daftar kedua. Misalnya, setelah membuka **Anggota**, muncul pilihan **Data Anggota**, **Sinergi**, dan **Pengaturan**.",
      ],
      gambar: { berkas: "2-menu", alt: "Daftar menu dashboard yang terbuka dengan menu Anggota ditandai" },
    },
    {
      id: "perlu-tindakan",
      judul: "Yang menunggu Anda",
      teks: ["Bagian **Perlu Tindakan** menampilkan pekerjaan yang tertunda. Kalau kosong, berarti semua sudah beres. Di bawahnya ada kartu ringkasan tiap menu. Klik **Lihat Semua** untuk membukanya."],
      gambar: { berkas: "3-perlu-tindakan", alt: "Bagian Perlu Tindakan dan kartu ringkasan tiap menu di dashboard" },
    },
    {
      id: "aksi-cepat",
      judul: "Jalan pintas",
      teks: ["**Aksi Cepat** di bagian paling bawah berisi pekerjaan yang paling sering dilakukan. Kalau Anda tidak punya izin untuk salah satunya, halamannya tidak akan terbuka."],
      gambar: { berkas: "4-aksi-cepat", alt: "Bagian Aksi Cepat berisi tombol Tambah Anggota, Buat Post, Buat Surat, dan lainnya" },
    },
    {
      id: "keluar",
      judul: "Keluar dari dashboard",
      langkah: [
        {
          judul: "Klik nama Anda di pojok kanan atas, lalu klik **Keluar**.",
          teks: ["Selalu lakukan ini kalau Anda memakai komputer bersama. Di menu yang sama ada **Panduan**, yang membuka halaman ini."],
          gambar: { berkas: "5-keluar", alt: "Menu akun di pojok kanan atas dengan tombol Keluar ditandai" },
        },
      ],
    },
  ],
};
