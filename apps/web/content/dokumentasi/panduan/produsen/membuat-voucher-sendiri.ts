import type { Panduan } from "../../tipe";

export const membuatVoucherSendiri: Panduan = {
  slug: "membuat-voucher-sendiri",
  judul: "Membuat voucher sendiri",
  ringkasan: "Potongan harga untuk produk Anda, misalnya saat ada promo.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["diskon", "promo", "kode", "potongan"],
  bagian: [
    {
      id: "penting",
      judul: "Siapa yang menanggung potongannya?",
      teks: [
        "Anda. Bagian organisasi tidak berkurang. Besar potongannya paling banyak sama dengan persen bagi hasil Anda.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Voucher**, lalu klik **Buat Voucher**.",
          gambar: { berkas: "1-buat-voucher", alt: "Halaman voucher produsen" },
        },
        {
          judul: "Isi kode, nama, dan nilai diskonnya.",
          teks: ["Buat kode yang pendek dan mudah diketik. Kode tidak bisa diganti setelah disimpan."],
          gambar: { berkas: "2-isi-diskon", alt: "Mengisi kode dan nilai diskon" },
        },
        {
          judul: "Pilih produknya dan batas pemakaiannya, lalu klik **Simpan Voucher**.",
          teks: ["Kalau batas dikosongkan, voucher bisa dipakai terus."],
          gambar: { berkas: "3-produk-dan-batas", alt: "Memilih produk dan batas voucher" },
        },
        {
          judul: "Voucher siap dibagikan.",
          gambar: { berkas: "4-hasil", alt: "Voucher di daftar" },
        },
      ],
    },
  ],
};
