import type { Panduan } from "../../tipe";

export const websiteDanDashboard: Panduan = {
  slug: "website-dan-dashboard",
  judul: "Website dan dashboard, apa bedanya?",
  ringkasan: "Dua tempat yang berbeda untuk dua keperluan yang berbeda.",
  diperbarui: "2027-01-01",
  untuk: "Siapa saja, terutama pengurus baru.",
  akses: "Tidak perlu akun untuk membaca panduan ini.",
  kataKunci: ["alamat", "login", "masuk", "halaman", "admin", "publik"],
  bagian: [
    {
      id: "beda",
      judul: "Bedanya",
      tabel: {
        kepala: ["", "Website", "Dashboard"],
        baris: [
          ["Untuk siapa", "Anggota dan umum", "Pengurus"],
          ["Isinya", "Berita, acara, produk, donasi, direktori, dan akun anggota", "Data anggota, keuangan, surat, pengaturan, dan isi website"],
          ["Perlu masuk?", "Tidak, kecuali untuk membuka akun sendiri", "Ya, dengan akun pengurus"],
        ],
      },
    },
    {
      id: "hubungan",
      judul: "Hubungannya",
      teks: [
        "Yang diisi pengurus di dashboard akan tampil di website. Contohnya, pengurus membuat acara di dashboard, lalu anggota mendaftar lewat website, dan nama pendaftarnya muncul lagi di dashboard.",
      ],
    },
    {
      id: "akun",
      judul: "Akunnya sama",
      teks: [
        "Akun anggota dan akun pengurus adalah akun yang sama. Anggota masuk lewat tombol **Masuk** di website ([caranya](masuk-ke-akun)). Pengurus masuk lewat halaman masuk dashboard ([caranya](masuk-dashboard-pertama-kali)).",
      ],
    },
  ],
};
