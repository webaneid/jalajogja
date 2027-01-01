import type { Panduan } from "../../tipe";

export const asalKirim: Panduan = {
  slug: "asal-kirim",
  judul: "Mengatur asal kirim",
  ringkasan: "Alamat gudang yang dipakai untuk menghitung ongkos kirim.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola toko.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["gudang", "ongkir", "ongkos kirim", "alamat toko", "lokasi"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Toko → Asal Kirim**, lalu klik **Tambah Asal Kirim**.",
          gambar: { berkas: "1-daftar", alt: "Daftar asal kirim" },
        },
        {
          judul: "Isi nama gudang, ketik nama kelurahan atau kecamatannya, pilih dari daftar, lalu isi alamat lengkapnya.",
          teks: ["Pembeli hanya melihat kota dan provinsinya."],
          gambar: { berkas: "2-isi-alamat", alt: "Formulir asal kirim" },
        },
        {
          judul: "Klik **Simpan**.",
          teks: ["Yang bertanda **Utama** dipakai untuk semua produk. Klik **Jadikan utama** untuk menggantinya."],
          gambar: { berkas: "3-tersimpan", alt: "Dua asal kirim yang tersimpan" },
        },
      ],
    },
    {
      id: "produk",
      judul: "Kalau satu produk dikirim dari tempat lain",
      teks: [
        "Buka produknya, lalu ganti **Asal Pengiriman**. Di tempat yang sama ada pilihan **Gratis Ongkir** dan **Lokasi Ambil Sendiri** untuk produk itu.",
      ],
      gambar: { berkas: "4-pilih-di-produk", alt: "Pilihan asal pengiriman di halaman produk" },
    },
  ],
};
