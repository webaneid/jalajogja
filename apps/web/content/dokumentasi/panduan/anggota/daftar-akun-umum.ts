import type { Panduan } from "../../tipe";

export const daftarAkunUmum: Panduan = {
  slug: "daftar-akun-umum",
  judul: "Mendaftar akun umum",
  ringkasan: "Membuat akun untuk wali santri dan masyarakat umum yang ingin belanja, berdonasi, atau ikut acara.",
  diperbarui: "2027-01-01",
  untuk: "Wali santri dan masyarakat umum yang bukan alumni Gontor.",
  akses: "Siapa saja. Siapkan nomor WhatsApp yang aktif.",
  kataKunci: ["register", "buat akun", "non anggota", "wali santri", "akun publik"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mendaftar",
      langkah: [
        {
          judul: "Klik **Daftar**, lalu pilih **Non Anggota IKPM Gontor**.",
          gambar: { berkas: "1-pilih-jenis", alt: "Halaman Daftar Akun dengan pilihan Non Anggota IKPM Gontor ditandai" },
        },
        {
          judul: "Isi nama, email, nomor WhatsApp, dan password, lalu klik **Daftar**.",
          gambar: { berkas: "2-isi-data", alt: "Formulir pendaftaran akun umum dengan tombol Daftar ditandai" },
        },
        {
          judul: "Masukkan 6 angka yang masuk ke WhatsApp Anda, lalu klik **Verifikasi**.",
          teks: ["Kodenya berlaku 5 menit."],
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Anda masuk ke halaman akun. Di sini Anda bisa melihat transaksi, tiket acara, dan alamat kirim."],
      gambar: { berkas: "3-akun-jadi", alt: "Halaman akun umum berisi menu Transaksi, Donasi, Agenda, dan Produk" },
    },
    {
      id: "beda",
      judul: "Bedanya dengan akun anggota",
      teks: [
        "Akun umum tidak punya menu data anggota, seperti Sinergi, Usaha, dan Pesantren.",
        "Ternyata Anda alumni? Tidak perlu membuat akun baru. Ikuti [Mengubah akun umum menjadi anggota](naik-jadi-anggota).",
      ],
    },
  ],
};
