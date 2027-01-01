import type { Panduan } from "../../tipe";

export const mendaftarEvent: Panduan = {
  slug: "mendaftar-event",
  judul: "Mendaftar event",
  ringkasan: "Memilih tiket dan mengisi data peserta.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang. Tiket anggota hanya untuk anggota.",
  akses: "Boleh tanpa akun, kecuali untuk tiket khusus anggota.",
  kataKunci: ["acara", "agenda", "tiket", "peserta", "daftar acara"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mendaftar",
      langkah: [
        {
          judul: "Buka **Agenda**, lalu klik acaranya.",
          gambar: { berkas: "1-agenda", alt: "Halaman Agenda berisi dua acara" },
        },
        {
          judul: "Baca waktu, tempat, dan pilihan tiketnya.",
          gambar: { berkas: "2-detail-event", alt: "Halaman acara dengan pilihan tiket" },
        },
        {
          judul: "Pilih tiket, isi data peserta dan cara bayar, lalu klik **Daftar & Lanjut Bayar**.",
          teks: ["Di HP, ketuk **Daftar** di bawah layar untuk membuka formulirnya.", "Satu pendaftaran untuk satu orang. Untuk acara gratis, tombolnya **Daftar Sekarang**."],
          gambar: { berkas: "3-isi-data", alt: "Tiket Anggota terpilih dengan tombol Daftar dan Lanjut Bayar ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Anda mendapat nomor pendaftaran. Untuk acara berbayar, klik **Selesaikan Pembayaran**, transfer, lalu [kirim buktinya](konfirmasi-pembayaran). Kursi Anda baru pasti setelah pembayaran dikonfirmasi.",
      ],
      gambar: { berkas: "4-hasil", alt: "Tiket pendaftaran dengan tombol Selesaikan Pembayaran" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tiket Anggota tidak bisa dipilih", solusi: "Masuk ke akun anggota dulu. Kalau organisasinya forum, pastikan Anda sudah [bergabung](bergabung-ke-forum)." },
        { masalah: "Acara daring, tautannya di mana?", solusi: "Tautan baru diberikan setelah pendaftaran Anda dikonfirmasi." },
      ],
    },
  ],
};
