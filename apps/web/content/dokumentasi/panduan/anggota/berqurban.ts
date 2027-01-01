import type { Panduan } from "../../tipe";

export const berqurban: Panduan = {
  slug: "berqurban",
  judul: "Berqurban",
  ringkasan: "Memilih hewan dan menuliskan atas nama siapa.",
  diperbarui: "2027-01-01",
  untuk: "Semua orang.",
  akses: "Tidak perlu akun.",
  kataKunci: ["kurban", "sapi", "kambing", "domba", "patungan", "shohibul qurban"],
  bagian: [
    {
      id: "langkah",
      judul: "Caranya",
      langkah: [
        {
          judul: "Buka program qurban di **Donasi**, lalu pilih hewannya.",
          teks: ["Di HP, ketuk bagian **Pesan Qurban** di bawah layar untuk membuka pilihannya.", "Sapi bertanda patungan berarti satu sapi untuk tujuh orang. Harganya untuk satu bagian."],
        },
        {
          judul: "Tulis **Atas Nama**, nomor HP, dan nama pemesan, lalu klik **Tambah ke Keranjang**.",
          teks: ["Atas Nama adalah orang yang diniatkan berqurban. Boleh berbeda dengan nama pemesan."],
          gambar: { berkas: "1-pilih-hewan", alt: "Sapi patungan terpilih dengan tombol Tambah ke Keranjang ditandai" },
        },
        {
          judul: "Buka keranjang, periksa, lalu klik **Konfirmasi Detail** untuk melanjutkan.",
          gambar: { berkas: "2-keranjang", alt: "Keranjang berisi satu bagian qurban sapi" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Setelah itu",
      teks: [
        "Buat tagihan, transfer, lalu [kirim buktinya](konfirmasi-pembayaran). Periksa lagi ejaan nama sebelum membayar, karena nama itulah yang dipakai panitia.",
      ],
    },
  ],
};
