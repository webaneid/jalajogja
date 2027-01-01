import type { Panduan } from "../../tipe";

export const bergabungKeForum: Panduan = {
  slug: "bergabung-ke-forum",
  judul: "Bergabung ke forum",
  ringkasan: "Forum tidak menambahkan anggota secara otomatis. Anda sendiri yang mendaftar.",
  diperbarui: "2027-01-01",
  untuk: "Anggota IKPM yang ingin ikut forum tertentu.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["gabung", "join", "komunitas", "menunggu persetujuan"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara bergabung",
      langkah: [
        {
          judul: "Masuk ke akun di website forum itu, lalu klik **Lanjut Gabung**.",
          teks: ["Kalau data Anda belum lengkap, tombolnya mengantar Anda mengisi data itu dulu. Batang hijau menunjukkan sampai di mana Anda sekarang."],
          gambar: { berkas: "1-belum-bergabung", alt: "Jendela Anda belum menjadi anggota dengan tombol Lanjut Gabung ditandai" },
        },
        {
          judul: "Centang persetujuan, lalu klik **Ya, Saya Ingin Bergabung**.",
          gambar: { berkas: "2-gabung", alt: "Halaman gabung dengan tombol Ya, Saya Ingin Bergabung ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Di sebagian forum, Anda langsung menjadi anggota. Di forum lain, pengurus memeriksa dulu dan Anda melihat tulisan bahwa permintaan sedang menunggu persetujuan.",
      ],
      gambar: { berkas: "3-terkirim", alt: "Pesan bahwa permintaan bergabung menunggu persetujuan pengurus" },
    },
    {
      id: "tidak-mau",
      judul: "Kalau tidak ingin bergabung",
      teks: ["Anda tetap bisa berbelanja, berdonasi, dan ikut acara yang terbuka untuk umum tanpa menjadi anggota forum."],
      langkah: [
        {
          judul: "Klik **Tidak mau gabung**.",
          teks: ["Jendela itu tidak muncul lagi. Kalau hanya ingin menundanya, klik **Nanti saja**."],
          gambar: { berkas: "4-tidak-mau", alt: "Tombol Tidak mau gabung ditandai" },
        },
        {
          judul: "Berubah pikiran? Buka halaman akun, lalu klik **Saya mau gabung**.",
          gambar: { berkas: "5-berubah-pikiran", alt: "Halaman akun dengan tombol Saya mau gabung ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Jendelanya tidak bisa ditutup", solusi: "Anda sudah mulai mendaftar di forum itu. Selesaikan langkahnya, atau klik **Tidak mau gabung**." },
        { masalah: "Sudah lama menunggu", solusi: "Hubungi pengurus forum. Nomornya ada di bagian bawah website." },
        { masalah: "Saya belum punya akun", solusi: "[Daftar dulu sebagai anggota IKPM](daftar-anggota-ikpm). Satu akun bisa dipakai di semua organisasi." },
      ],
    },
  ],
};
