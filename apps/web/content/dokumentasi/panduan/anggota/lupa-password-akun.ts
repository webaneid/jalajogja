import type { Panduan } from "../../tipe";

export const lupaPasswordAkun: Panduan = {
  slug: "lupa-password-akun",
  judul: "Lupa password",
  ringkasan: "Membuat password baru lewat email atau WhatsApp.",
  diperbarui: "2027-01-01",
  untuk: "Pemilik akun yang tidak ingat passwordnya.",
  akses: "Email atau nomor WhatsApp yang dipakai saat mendaftar masih aktif.",
  kataKunci: ["reset", "ganti password", "tidak bisa masuk", "lupa sandi"],
  bagian: [
    {
      id: "email",
      judul: "Lewat email",
      langkah: [
        {
          judul: "Di halaman Masuk, klik **Lupa password?**",
          gambar: { berkas: "1-lupa-password", alt: "Halaman Masuk dengan tautan Lupa password ditandai" },
        },
        {
          judul: "Isi email akun Anda, lalu klik **Kirim Tautan Reset**.",
          gambar: { berkas: "2-lewat-email", alt: "Formulir Lupa Password lewat email" },
        },
        {
          judul: "Buka email Anda, lalu klik tautan di dalamnya.",
          teks: ["Tautannya berlaku 1 jam. Kalau belum ada, lihat juga folder spam."],
          gambar: { berkas: "3-tautan-terkirim", alt: "Pemberitahuan bahwa tautan reset sudah dikirim ke email" },
        },
        {
          judul: "Ketik password baru dua kali, lalu klik **Simpan Password Baru**.",
          gambar: { berkas: "4-password-baru", alt: "Halaman Buat Password Baru dengan tombol Simpan Password Baru ditandai" },
        },
      ],
    },
    {
      id: "whatsapp",
      judul: "Lewat WhatsApp",
      teks: ["Pilihan ini muncul kalau organisasi Anda sudah menyambungkan WhatsApp."],
      langkah: [
        {
          judul: "Pilih **Lewat WhatsApp**, isi nomor Anda, lalu klik **Kirim Kode OTP**.",
          gambar: { berkas: "5-lewat-whatsapp", alt: "Formulir Lupa Password lewat WhatsApp" },
        },
        { judul: "Masukkan 6 angka yang Anda terima, lalu buat password baru." },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Password lama tidak berlaku lagi. Masuk dengan password baru."],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Email tidak pernah datang", solusi: "Mungkin email yang Anda isi bukan email akun Anda. Sistem sengaja tidak memberi tahu apakah sebuah email terdaftar." },
        { masalah: "Email dan nomor lama sudah tidak aktif", solusi: "Minta [kode aktivasi](mengaktifkan-akun) ke pengurus." },
      ],
    },
  ],
};
