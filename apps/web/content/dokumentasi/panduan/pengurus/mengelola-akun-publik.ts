import type { Panduan } from "../../tipe";

export const mengelolaAkunPublik: Panduan = {
  slug: "mengelola-akun-publik",
  judul: "Melihat dan menambah akun publik",
  ringkasan: "Akun publik dimiliki orang yang bukan anggota IKPM, misalnya donatur atau pembeli dari luar.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan sekretaris.",
  akses: "Ketua, atau pengurus dengan akses ke Akun.",
  kataKunci: ["akun umum", "pembeli", "donatur", "non anggota"],
  bagian: [
    {
      id: "beda",
      judul: "Akun publik atau anggota?",
      teks: [
        "Anggota IKPM dikelola di menu **Anggota**. Menu **Akun** hanya berisi orang yang mendaftar sebagai umum. Kalau ternyata ia alumni, ia bisa [naik menjadi anggota](naik-jadi-anggota) dari akunnya sendiri.",
      ],
    },
    {
      id: "langkah",
      judul: "Menambah akun",
      langkah: [
        {
          judul: "Buka **Akun**, lalu klik **Tambah Akun**.",
          teks: ["Biasanya orang mendaftar sendiri lewat website. Cara ini untuk membantu yang kesulitan."],
          gambar: { berkas: "1-tambah-akun", alt: "Halaman Akun Publik" },
        },
        {
          judul: "Isi nama, email, dan nomor HP.",
          teks: ["Email dan nomor HP tidak boleh sama dengan akun lain."],
          gambar: { berkas: "2-isi-data-akun", alt: "Formulir akun publik" },
        },
        {
          judul: "Kosongkan kata sandi, lalu klik **Simpan Akun**.",
          teks: ["Pemiliknya membuat kata sandi sendiri lewat **Lupa password**. Jadi Anda tidak perlu mengetahui kata sandinya."],
          gambar: { berkas: "3-simpan", alt: "Bagian kata sandi dan tombol Simpan Akun" },
        },
        {
          judul: "Halaman akun menampilkan data dan riwayat transaksinya.",
          gambar: { berkas: "4-halaman-akun", alt: "Halaman satu akun" },
        },
        {
          judul: "Cari akun lewat nama, email, atau nomor HP.",
          gambar: { berkas: "5-daftar-akun", alt: "Daftar akun publik" },
        },
      ],
    },
  ],
};
