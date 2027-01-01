import type { Panduan } from "../../tipe";

export const masukDashboardPertamaKali: Panduan = {
  slug: "masuk-dashboard-pertama-kali",
  judul: "Masuk ke dashboard untuk pertama kali",
  ringkasan: "Menerima undangan pengurus, masuk ke dashboard, dan mengganti password yang terlupa.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang baru mendapat tautan undangan.",
  akses: "Siapa pun yang sudah diundang menjadi pengurus.",
  kataKunci: ["login", "undangan", "link", "lupa password", "reset", "kata sandi", "akun"],
  bagian: [
    {
      id: "terima-undangan",
      judul: "Terima undangan",
      teks: ["Tautan undangan dikirim oleh pengurus lain, biasanya lewat WhatsApp. Tautan ini berlaku 7 hari dan hanya untuk Anda."],
      langkah: [
        {
          judul: "Buka tautan undangannya.",
          teks: [
            "Kalau Anda sudah punya akun anggota, klik **Login untuk menerima undangan**, lalu lanjut ke langkah 3.",
            "Kalau belum, klik **Klaim & verifikasi akun**.",
          ],
          gambar: { berkas: "1-undangan", alt: "Halaman undangan pengurus untuk Maryam Salsabila dengan tombol Klaim & verifikasi akun ditandai" },
        },
        {
          judul: "Buat akun Anda, lalu buka lagi tautan undangannya.",
          teks: ["Kalau kode verifikasinya tidak sampai, minta pengurus mengirim **kode aktivasi**. Kode itu dipakai untuk membuat password sendiri. Pengurus bisa membaca caranya di [Mengirim kode aktivasi](kode-aktivasi-anggota)."],
        },
        {
          judul: "Klik **Terima Undangan & Masuk Dashboard**.",
          teks: ["Periksa dulu nama di bagian **Login sebagai**. Pastikan itu memang akun Anda."],
          gambar: { berkas: "2-terima-undangan", alt: "Undangan yang siap diterima dengan tombol Terima Undangan & Masuk Dashboard ditandai" },
        },
      ],
    },
    {
      id: "masuk",
      judul: "Masuk di hari berikutnya",
      langkah: [
        {
          judul: "Buka **jalakarta.com/app/login**, isi email dan password, lalu klik **Masuk**.",
          teks: ["Simpan alamat ini di bookmark supaya mudah dibuka lagi."],
          gambar: { berkas: "3-halaman-masuk", alt: "Halaman masuk dashboard dengan email dan password terisi dan tombol Masuk ditandai" },
        },
        {
          judul: "Dashboard terbuka.",
          teks: ["Di HP, menunya ada di balik ikon tiga garis di pojok kiri atas."],
          gambar: { berkas: "4-dashboard", alt: "Halaman utama dashboard Forum Contoh Nusantara setelah berhasil masuk" },
        },
      ],
    },
    {
      id: "lupa-password",
      judul: "Kalau lupa password",
      langkah: [
        {
          judul: "Di halaman masuk, klik **Lupa password?**, isi email Anda, lalu klik **Kirim Tautan Reset**.",
          gambar: { berkas: "5-lupa-password", alt: "Halaman lupa password dengan tombol Kirim Tautan Reset ditandai" },
        },
        { judul: "Buka email Anda, klik tautannya, lalu buat password baru.", teks: ["Tautannya berlaku 1 jam. Kalau tidak ada di kotak masuk, cek folder spam."] },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Undangan kadaluarsa", solusi: "Undangan hanya berlaku 7 hari. Minta pengurus membuat undangan baru." },
        { masalah: "Muncul tulisan Anda sedang login dengan akun lain", solusi: "Browser masih memakai akun orang lain. Keluar dulu dari akun itu, atau buka tautannya di jendela privat (penyamaran)." },
        { masalah: "Menu yang saya cari tidak ada", solusi: "Setiap peran melihat menu yang berbeda. Cek di [Hak akses pengurus](hak-akses-pengurus)." },
      ],
    },
  ],
};
