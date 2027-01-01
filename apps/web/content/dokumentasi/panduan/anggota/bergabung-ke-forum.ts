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
          judul: "Masuk ke akun di website forum itu. Kalau belum bergabung, ada ajakan di bagian atas.",
          gambar: { berkas: "1-belum-bergabung", alt: "Halaman akun dengan ajakan bergabung ke forum" },
        },
        {
          judul: "Buka halaman gabung, centang persetujuan, lalu klik **Ya, Saya Ingin Bergabung**.",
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
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Sudah lama menunggu", solusi: "Hubungi pengurus forum. Nomornya ada di bagian bawah website." },
        { masalah: "Saya belum punya akun", solusi: "[Daftar dulu sebagai anggota IKPM](daftar-anggota-ikpm). Satu akun bisa dipakai di semua organisasi." },
      ],
    },
  ],
};
