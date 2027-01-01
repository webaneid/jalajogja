import type { Panduan } from "../../tipe";

export const naikJadiAnggota: Panduan = {
  slug: "naik-jadi-anggota",
  judul: "Mengubah akun umum menjadi anggota",
  ringkasan: "Untuk alumni Gontor yang terlanjur mendaftar sebagai non anggota.",
  diperbarui: "2027-01-01",
  untuk: "Pemilik akun umum yang ternyata alumni Gontor.",
  akses: "Anda sudah masuk ke akun umum Anda.",
  kataKunci: ["upgrade", "alumni", "akun publik", "jadi anggota"],
  bagian: [
    {
      id: "langkah",
      judul: "Caranya",
      langkah: [
        {
          judul: "Di halaman akun, klik **Daftar menjadi Anggota**.",
          teks: ["Di HP, tombolnya bisa tertutup sebagian oleh kartu hijau. Ketuk bagian atas tombol yang masih terlihat."],
          gambar: { berkas: "1-ajakan", alt: "Halaman akun umum dengan tombol Daftar menjadi Anggota ditandai" },
        },
        {
          judul: "Periksa nama Anda, setujui syaratnya, lalu klik **Daftar menjadi Anggota**.",
          teks: ["Isi Nomor Induk Gontor kalau Anda ingat."],
          gambar: { berkas: "2-isi-data", alt: "Formulir Daftar menjadi Anggota dengan nama, email, dan nomor HP" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Akun Anda menjadi akun anggota. Email, password, dan riwayat transaksi tetap sama. Lanjutkan dengan [Melengkapi data diri](melengkapi-data-diri)."],
      gambar: { berkas: "3-hasil", alt: "Halaman Lengkapi Data Anggota setelah akun menjadi anggota" },
    },
  ],
};
