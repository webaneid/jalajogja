import type { Panduan } from "../../tipe";

export const fotoSaya: Panduan = {
  slug: "foto-saya",
  judul: "Mengelola foto yang Anda unggah",
  ringkasan: "Semua foto yang pernah Anda unggah ada di satu tempat.",
  diperbarui: "2027-01-01",
  untuk: "Semua anggota.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["galeri", "hapus foto", "upload", "unggah"],
  bagian: [
    {
      id: "langkah",
      judul: "Membuka dan menambah foto",
      langkah: [
        {
          judul: "Di halaman akun, klik **Foto Saya**.",
          gambar: { berkas: "1-menu", alt: "Halaman akun dengan kotak Foto Saya ditandai" },
        },
        {
          judul: "Klik kotak bergaris putus-putus untuk menambah foto.",
          teks: ["Bisa beberapa foto sekaligus, masing-masing paling besar 10 MB."],
          gambar: { berkas: "2-foto-tersimpan", alt: "Dua foto sudah tersimpan di halaman Foto Saya" },
        },
      ],
    },
    {
      id: "hapus",
      judul: "Menghapus foto",
      teks: [
        "Di komputer, arahkan penunjuk ke foto lalu klik gambar tempat sampah.",
        "Kalau fotonya masih dipakai di data usaha atau profil, ganti dulu fotonya di sana.",
      ],
    },
    {
      id: "siapa",
      judul: "Siapa yang bisa melihat?",
      teks: [
        "Halaman Foto Saya hanya bisa dibuka oleh Anda. Foto baru terlihat orang lain setelah Anda pasang di profil, usaha, atau pesantren.",
      ],
    },
  ],
};
