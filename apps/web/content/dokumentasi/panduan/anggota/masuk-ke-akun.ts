import type { Panduan } from "../../tipe";

export const masukKeAkun: Panduan = {
  slug: "masuk-ke-akun",
  judul: "Masuk dan keluar dari akun",
  ringkasan: "Tiga cara masuk: email dan password, kode WhatsApp, atau Google.",
  diperbarui: "2027-01-01",
  untuk: "Semua pemilik akun di website organisasi.",
  akses: "Anda sudah punya akun.",
  kataKunci: ["login", "sign in", "logout", "google", "otp", "whatsapp"],
  bagian: [
    {
      id: "email",
      judul: "Dengan email dan password",
      langkah: [
        {
          judul: "Klik **Masuk** di bagian atas website.",
          gambar: { berkas: "1-tombol-masuk", alt: "Bagian atas website organisasi dengan tombol Masuk" },
        },
        {
          judul: "Isi email dan password, lalu klik **Masuk**.",
          gambar: { berkas: "2-email-password", alt: "Halaman Masuk dengan email dan password terisi" },
        },
      ],
    },
    {
      id: "whatsapp",
      judul: "Dengan kode WhatsApp",
      teks: ["Cocok kalau Anda lupa password. Pilihan ini hanya muncul kalau organisasi Anda sudah menyambungkan WhatsApp."],
      langkah: [
        {
          judul: "Pilih **WhatsApp OTP**, isi nomor Anda, lalu klik **Kirim Kode OTP**.",
          gambar: { berkas: "3-nomor-whatsapp", alt: "Pilihan WhatsApp OTP dengan nomor terisi dan tombol Kirim Kode OTP ditandai" },
        },
        {
          judul: "Masukkan 6 angka yang Anda terima, lalu klik **Masuk**.",
          teks: ["Kodenya berlaku 5 menit."],
          gambar: { berkas: "4-kode", alt: "Kolom kode berisi enam angka dengan tombol Masuk ditandai" },
        },
      ],
    },
    {
      id: "google",
      judul: "Dengan Google",
      teks: ["Klik **Login dengan Google**, lalu pilih akun Google Anda. Gunakan akun Google yang emailnya sama dengan email akun Anda."],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Anda masuk ke halaman akun. Semua data dan riwayat Anda ada di sini."],
      gambar: { berkas: "5-halaman-akun", alt: "Halaman akun anggota berisi kartu keanggotaan dan menu" },
    },
    {
      id: "keluar",
      judul: "Keluar dari akun",
      teks: ["Klik **Keluar** di menu. Selalu lakukan ini kalau Anda memakai perangkat milik orang lain."],
      gambar: { berkas: "6-keluar", alt: "Menu akun dengan tombol Keluar" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Password salah terus", solusi: "Ikuti [Lupa password](lupa-password-akun)." },
        { masalah: "Pengurus memasukkan data saya, tetapi saya belum pernah membuat password", solusi: "Minta [kode aktivasi](mengaktifkan-akun) ke pengurus." },
        { masalah: "Nomor tidak terdaftar", solusi: "Nomor Anda berbeda dengan yang tercatat. Coba masuk dengan email, atau hubungi pengurus." },
      ],
    },
  ],
};
