import type { Panduan } from "../../tipe";

export const daftarAnggotaIkpm: Panduan = {
  slug: "daftar-anggota-ikpm",
  judul: "Mendaftar sebagai anggota IKPM",
  ringkasan: "Membuat akun untuk alumni Gontor, dari mengisi formulir sampai akun siap dipakai.",
  diperbarui: "2027-01-01",
  untuk: "Alumni Gontor yang belum punya akun.",
  akses: "Siapa saja. Siapkan nomor WhatsApp yang aktif.",
  kataKunci: ["register", "buat akun", "alumni", "stambuk", "nomor induk", "otp"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mendaftar",
      langkah: [
        {
          judul: "Buka website organisasi Anda, klik **Daftar**, lalu pilih **Anggota IKPM Gontor**.",
          teks: ["Bukan alumni? Ikuti panduan [Mendaftar akun umum](daftar-akun-umum)."],
          gambar: { berkas: "1-pilih-jenis", alt: "Halaman Daftar Akun dengan pilihan Anggota IKPM Gontor ditandai" },
        },
        {
          judul: "Isi formulirnya, lalu klik **Daftar**.",
          teks: [
            "Isi **Nomor Induk Gontor** kalau Anda ingat. Sistem memakainya untuk mencari data Anda yang mungkin sudah dimasukkan pengurus.",
            "Password minimal 8 karakter. Anda juga bisa memakai tombol **Daftar dengan Google**.",
          ],
          gambar: { berkas: "2-isi-data", alt: "Formulir pendaftaran berisi nama, email, nomor WhatsApp, dan password" },
        },
        {
          judul: "Kalau diminta kode, masukkan 6 angka yang masuk ke WhatsApp Anda, lalu klik **Verifikasi**.",
          teks: ["Tidak semua organisasi memakai kode. Kalau kolomnya tidak muncul, akun Anda langsung jadi. Kalau data Anda sudah tercatat sebagai anggota, kode selalu diminta.", "Kodenya berlaku 5 menit. Jangan berikan kode ini kepada siapa pun, termasuk pengurus."],
          gambar: { berkas: "3-kode-whatsapp", alt: "Kolom Kode OTP berisi enam angka dengan tombol Verifikasi ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Akun Anda jadi dan Anda langsung dibawa ke halaman data diri. Lanjutkan dengan [Melengkapi data diri](melengkapi-data-diri)."],
      gambar: { berkas: "4-akun-jadi", alt: "Halaman Lengkapi Data Anggota langkah pertama setelah mendaftar" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul \"Kode verifikasi belum bisa dikirim saat ini\"", solusi: "WhatsApp organisasi sedang terputus. Hubungi pengurus, lalu coba lagi setelah tersambung." },
        { masalah: "Kode tidak masuk", solusi: "Pastikan nomornya aktif di WhatsApp, lalu klik **Kirim ulang**. Satu nomor hanya bisa meminta 3 kode dalam satu jam." },
        { masalah: "Nomor atau email sudah terdaftar", solusi: "Anda sudah punya akun. Masuk seperti biasa, atau ikuti [Lupa password](lupa-password-akun)." },
        { masalah: "Kode dikirim ke nomor lama yang sudah tidak aktif", solusi: "Data Anda sudah ada, tetapi nomornya lama. Minta pengurus memperbarui nomor atau memberi [kode aktivasi](mengaktifkan-akun)." },
      ],
    },
  ],
};
