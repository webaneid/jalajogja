import type { Panduan } from "../../tipe";

export const mengisiGudangDanKurir: Panduan = {
  slug: "mengisi-gudang-dan-kurir",
  judul: "Mengisi gudang dan kurir",
  ringkasan: "Alamat gudang menentukan ongkos kirim yang dibayar pembeli. Isi ini sebelum mulai berjualan.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["alamat", "asal kirim", "ongkir", "kurir", "JNE"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Profil** dan periksa datanya.",
          teks: ["Nama dan kontak diambil dari data usaha di akun Anda. Bagi hasil dan batas produk diatur pengurus."],
          gambar: { berkas: "1-profil", alt: "Halaman profil produsen" },
        },
        {
          judul: "Di bagian **Asal Kirim**, klik **Tambah Asal Kirim**.",
          gambar: { berkas: "2-tambah-gudang", alt: "Tombol Tambah Asal Kirim" },
        },
        {
          judul: "Isi nama tempat, cari kelurahannya, tulis alamatnya, lalu klik **Simpan**.",
          teks: ["Kalau punya lebih dari satu gudang, tambahkan semuanya. Yang berlabel **Utama** dipakai untuk semua produk."],
          gambar: { berkas: "3-isi-alamat", alt: "Mengisi alamat gudang" },
        },
        {
          judul: "Centang kurir yang dekat dari gudang Anda, lalu klik **Simpan Kurir**.",
          teks: ["Hanya kurir ini yang bisa dipilih pembeli untuk paket Anda."],
          gambar: { berkas: "4-pilih-kurir", alt: "Pilihan kurir dan tombol Simpan Kurir" },
        },
      ],
    },
  ],
};
