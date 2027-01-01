import type { Panduan } from "../../tipe";

export const membuatTagihan: Panduan = {
  slug: "membuat-tagihan",
  judul: "Membuat tagihan",
  ringkasan: "Menagih seseorang tanpa menunggu ia berbelanja di website, misalnya untuk sewa stan.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["invoice", "nagih", "billing", "manual", "jatuh tempo"],
  bagian: [
    {
      id: "kapan",
      judul: "Kapan dipakai?",
      teks: [
        "Belanja, donasi, dan tiket di website sudah membuat tagihan sendiri. Pakai cara ini untuk tagihan di luar itu.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Billing**, lalu klik **Buat Invoice**.",
          gambar: { berkas: "1-buat-invoice", alt: "Tombol Buat Invoice" },
        },
        {
          judul: "Ketik nama yang ditagih.",
          teks: ["Kalau ia anggota, pilih dari daftar yang muncul supaya kontaknya terisi otomatis. Kalau bukan, ketik saja namanya."],
          gambar: { berkas: "2-cari-anggota", alt: "Mencari nama anggota" },
        },
        {
          judul: "Isi yang ditagih dan harganya.",
          gambar: { berkas: "3-isi-item", alt: "Baris item tagihan berisi sewa stan bazar" },
        },
        {
          judul: "Tentukan tanggal jatuh tempo, lalu klik **Buat Invoice**.",
          gambar: { berkas: "4-simpan", alt: "Tanggal jatuh tempo dan tombol Buat Invoice" },
        },
        {
          judul: "Tagihan selesai dibuat.",
          gambar: { berkas: "5-hasil", alt: "Halaman tagihan yang baru dibuat" },
        },
      ],
    },
    {
      id: "dibayar",
      judul: "Kalau sudah dibayar langsung ke Anda",
      langkah: [
        {
          judul: "Buka tagihannya, lalu klik **Konfirmasi Pembayaran**.",
          gambar: { berkas: "6-tombol-konfirmasi", alt: "Tombol Konfirmasi Pembayaran" },
        },
        {
          judul: "Isi nominal dan cara bayarnya, lalu simpan.",
          teks: ["Boleh kurang dari total. Sisanya tetap tercatat sebagai kekurangan."],
          gambar: { berkas: "7-isi-pembayaran", alt: "Formulir pembayaran yang diterima" },
        },
      ],
    },
  ],
};
