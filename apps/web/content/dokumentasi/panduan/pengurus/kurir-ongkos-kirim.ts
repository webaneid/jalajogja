import type { Panduan } from "../../tipe";

export const kurirOngkosKirim: Panduan = {
  slug: "kurir-ongkos-kirim",
  judul: "Memilih kurir untuk ongkos kirim",
  ringkasan: "Ongkos kirim dihitung otomatis saat pembeli membayar.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan pengurus toko.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["ongkir", "JNE", "J&T", "RajaOngkir", "kurir"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Add-on**, lalu di **Ongkos Kirim (RajaOngkir)** klik **Konfigurasi**.",
          teks: ["Kalau belum aktif, klik **Install** dulu."],
          gambar: { berkas: "1-daftar-add-on", alt: "Daftar add-on" },
        },
        {
          judul: "Centang kurir yang ada di dekat tempat Anda mengirim, lalu klik **Simpan**.",
          teks: ["Cukup pilih dua atau tiga supaya pembeli tidak bingung."],
          gambar: { berkas: "2-pilih-kurir", alt: "Pilihan kurir" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Setelah ini",
      teks: [
        "Isi [alamat asal kirim](asal-kirim) supaya ongkosnya bisa dihitung. Isi juga berat setiap produk.",
      ],
    },
  ],
};
