import type { Panduan } from "../../tipe";

export const membuatJurnal: Panduan = {
  slug: "membuat-jurnal",
  judul: "Membuat jurnal manual",
  ringkasan: "Untuk catatan yang tidak punya menu sendiri, misalnya menyetor uang tunai ke bank.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara yang mengerti debit dan kredit.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["debit", "kredit", "akuntansi", "buku", "setor"],
  bagian: [
    {
      id: "perlu",
      judul: "Apakah Anda perlu ini?",
      teks: [
        "Biasanya tidak. Pemasukan, pengeluaran, donasi, dan penjualan sudah membuat jurnal sendiri. Jurnal manual hanya untuk hal di luar itu.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Jurnal**, lalu klik **Jurnal Manual**.",
          gambar: { berkas: "1-daftar-jurnal", alt: "Daftar jurnal dan tombol Jurnal Manual" },
        },
        {
          judul: "Isi keterangan, akun, dan jumlahnya, lalu klik **Simpan Jurnal**.",
          teks: ["Total debit dan kredit harus sama. Pada contoh ini uang di **Bank** bertambah (debit) dan **Kas Tunai** berkurang (kredit)."],
          gambar: { berkas: "2-isi-jurnal", alt: "Jurnal setor tunai ke bank dengan debit dan kredit seimbang" },
        },
        {
          judul: "Jurnal muncul di daftar.",
          gambar: { berkas: "3-hasil", alt: "Jurnal baru di daftar" },
        },
      ],
    },
  ],
};
