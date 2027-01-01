import type { Panduan } from "../../tipe";

export const emailOrganisasi: Panduan = {
  slug: "email-organisasi",
  judul: "Memakai email organisasi sendiri",
  ringkasan: "Supaya tagihan dan pemberitahuan terkirim dari alamat organisasi Anda. Bagian ini tidak wajib.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["SMTP", "Gmail", "Resend", "app password", "pengirim email"],
  bagian: [
    {
      id: "perlu",
      judul: "Apakah saya perlu mengisinya?",
      teks: [
        "Tidak harus. Kalau kosong, email tetap terkirim lewat Jalakarta dengan nama organisasi Anda.",
      ],
    },
    {
      id: "gmail",
      judul: "Memakai Gmail",
      langkah: [
        {
          judul: "Buka **Pengaturan → Email / SMTP**.",
          gambar: { berkas: "1-penyedia-email", alt: "Halaman pengaturan email" },
        },
        {
          judul: "Pilih **Gmail**, lalu isi alamat Gmail dan App Password.",
          teks: ["App Password bukan kata sandi Gmail Anda. Buat di myaccount.google.com/apppasswords setelah Verifikasi 2 Langkah menyala."],
          gambar: { berkas: "2-gmail", alt: "Pengaturan untuk Gmail" },
        },
        {
          judul: "Klik **Simpan**, lalu klik **Kirim Test Email**.",
          teks: ["Periksa kotak masuk dan folder spam."],
          gambar: { berkas: "3-simpan-dan-uji", alt: "Tombol Simpan dan Kirim Test Email" },
        },
      ],
    },
    {
      id: "resend",
      judul: "Memakai domain sendiri lewat Resend",
      langkah: [
        {
          judul: "Pilih **Resend**, lalu buka **Panduan mendaftar Resend dengan domain sendiri**.",
          teks: ["Petunjuknya ada di halaman itu, termasuk cara memverifikasi domain."],
          gambar: { berkas: "4-resend", alt: "Pengaturan untuk Resend" },
        },
      ],
    },
    {
      id: "pilih",
      judul: "Mana yang cocok?",
      tabel: {
        kepala: ["Pilihan", "Cocok untuk"],
        baris: [
          ["Dikosongkan", "Organisasi yang baru mulai"],
          ["Gmail", "Sudah punya Gmail organisasi, sampai sekitar 500 email sehari"],
          ["Resend", "Sudah punya domain sendiri, gratis sekitar 100 email sehari"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Kirim Test Email gagal dengan Gmail", solusi: "Pastikan yang diisi adalah App Password 16 huruf, bukan kata sandi biasa." },
        { masalah: "Kata sandi yang tersimpan tidak terlihat", solusi: "Memang disembunyikan. Kosongkan kolomnya kalau tidak ingin mengganti." },
      ],
    },
  ],
};
