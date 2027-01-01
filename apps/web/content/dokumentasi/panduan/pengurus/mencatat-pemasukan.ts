import type { Panduan } from "../../tipe";

export const mencatatPemasukan: Panduan = {
  slug: "mencatat-pemasukan",
  judul: "Mencatat pemasukan",
  ringkasan: "Mencatat uang masuk yang tidak lewat website, misalnya iuran yang dibayar tunai.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["uang masuk", "iuran", "kas masuk", "tunai"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Pemasukan**, lalu klik **Catat Pemasukan**.",
          gambar: { berkas: "1-catat-pemasukan", alt: "Tombol Catat Pemasukan" },
        },
        {
          judul: "Isi jumlah, nama pembayar, dan keterangannya, lalu klik **Catat Pemasukan**.",
          teks: ["Pilih jenis pemasukan dan cara bayarnya dengan benar, karena menentukan letaknya di laporan."],
          gambar: { berkas: "2-isi-form", alt: "Formulir pemasukan yang sudah diisi" },
        },
        {
          judul: "Buka catatan itu, lalu klik **Konfirmasi Lunas**.",
          teks: ["Sebelum dikonfirmasi, pemasukan ini **belum** dihitung di laporan."],
          gambar: { berkas: "3-konfirmasi-lunas", alt: "Tombol Konfirmasi Lunas" },
        },
        {
          judul: "Selesai. Jurnalnya dibuat otomatis.",
          gambar: { berkas: "4-hasil", alt: "Pemasukan yang sudah lunas beserta jurnalnya" },
        },
      ],
    },
    {
      id: "ingat",
      judul: "Yang perlu diingat",
      poin: [
        "Pembayaran dari website **jangan** dicatat lagi di sini, nanti terhitung dua kali. Pakai [Memverifikasi pembayaran](memverifikasi-pembayaran).",
        "Donasi yang diterima langsung dicatat lewat [Mencatat donasi](mencatat-donasi).",
      ],
    },
  ],
};
