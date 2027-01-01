import type { Panduan } from "../../tipe";

export const membuatVoucher: Panduan = {
  slug: "membuat-voucher",
  judul: "Membuat voucher diskon",
  ringkasan: "Kode potongan harga untuk produk, tiket, atau donasi.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["diskon", "promo", "kupon", "kode", "potongan"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Billing → Voucher**, lalu klik **Buat Voucher**.",
          gambar: { berkas: "1-buat-voucher", alt: "Tombol Buat Voucher" },
        },
        {
          judul: "Isi kode, nama, dan besar potongannya.",
          teks: ["Potongan bisa berupa persen atau rupiah. Kode inilah yang diketik pembeli saat membayar."],
          gambar: { berkas: "2-isi-voucher", alt: "Kode voucher dan potongan 20 persen" },
        },
        {
          judul: "Centang barang yang mendapat potongan, atur batas pemakaian, lalu klik **Simpan Voucher**.",
          teks: ["Potongan hanya berlaku untuk barang yang dicentang, bukan untuk seluruh belanjaan."],
          gambar: { berkas: "3-sasaran-dan-batas", alt: "Pilihan produk dan batas pemakaian voucher" },
        },
        {
          judul: "Voucher muncul di daftar dan siap dibagikan.",
          gambar: { berkas: "4-hasil", alt: "Voucher baru di daftar" },
        },
      ],
    },
    {
      id: "batas",
      judul: "Batas yang bisa dipasang",
      poin: [
        "Jumlah pemakaian seluruhnya, dan jumlah pemakaian tiap orang",
        "Tanggal mulai dan berakhir",
        "Khusus untuk nomor HP atau email tertentu",
      ],
    },
    {
      id: "pembeli",
      judul: "Cara pembeli memakainya",
      teks: [
        "Lihat [Memakai voucher](memakai-voucher) di dokumentasi anggota.",
      ],
    },
  ],
};
