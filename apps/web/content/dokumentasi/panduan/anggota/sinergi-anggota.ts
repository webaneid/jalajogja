import type { Panduan } from "../../tipe";

export const sinergiAnggota: Panduan = {
  slug: "sinergi-anggota",
  judul: "Mencari rekan lewat Sinergi",
  ringkasan: "Melihat siapa yang menyediakan apa yang Anda cari, dan siapa yang mencari apa yang Anda sediakan.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang sudah mengisi usaha, pekerjaan, atau pesantren.",
  akses: "Anda sudah masuk ke akun anggota. Isi dulu salah satu data: [usaha](mengisi-data-usaha), [pekerjaan](mengisi-data-profesional), atau [pesantren](mengisi-data-pesantren).",
  kataKunci: ["circle", "kerja sama", "papan kebutuhan", "mencari pemasok", "jaringan"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara memakai",
      langkah: [
        {
          judul: "Di halaman akun, buka **Sinergi**.",
          teks: ["Bagian atas menampilkan anggota yang cocok: yang Anda cari mereka sediakan, atau sebaliknya."],
          gambar: { berkas: "1-halaman-sinergi", alt: "Halaman Sinergi dengan daftar anggota yang cocok" },
        },
        {
          judul: "Gulir ke bagian circle untuk melihat anggota yang dekat dengan Anda.",
          teks: ["Kedekatan bisa dilihat dari wilayah atau dari kesamaan lainnya."],
          gambar: { berkas: "2-circle", alt: "Daftar anggota dari circle yang sama" },
        },
        {
          judul: "Buka papan kebutuhan untuk melihat semua yang sedang dicari.",
          gambar: { berkas: "3-papan-kebutuhan", alt: "Papan berisi kebutuhan anggota" },
        },
      ],
    },
    {
      id: "cocok",
      judul: "Supaya lebih banyak yang cocok",
      poin: [
        "Isi **yang Anda sediakan** dan **yang Anda cari** di data usaha, pekerjaan, atau pesantren.",
        "Pakai kata yang umum. \"Katering\" lebih mudah ditemukan daripada \"katering premium Bu Aisyah\".",
        "Tulis satu hal per kata kunci, jangan digabung.",
      ],
    },
    {
      id: "siapa",
      judul: "Siapa yang melihat saya?",
      teks: [
        "Anggota lain bisa menemukan nama dan usaha Anda di sini, termasuk anggota dari organisasi lain di Jalakarta. Nomor HP hanya terlihat kalau Anda menandainya **Publik**.",
      ],
    },
  ],
};
