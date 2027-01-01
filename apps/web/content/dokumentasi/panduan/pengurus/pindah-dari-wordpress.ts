import type { Panduan } from "../../tipe";

export const pindahDariWordpress: Panduan = {
  slug: "pindah-dari-wordpress",
  judul: "Memindahkan artikel dari WordPress",
  ringkasan: "Artikel dan halaman dari website lama dipindahkan sekaligus, tidak perlu disalin satu per satu.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["import", "WXR", "migrasi", "website lama", "XML"],
  bagian: [
    {
      id: "ambil",
      judul: "Mengambil berkas dari WordPress",
      teks: [
        "Di website lama, buka **Tools → Export**, pilih **All content**, lalu unduh berkasnya. Hasilnya satu berkas berakhiran .xml. Jangan matikan website lama dulu, karena gambarnya diambil dari sana.",
      ],
    },
    {
      id: "langkah",
      judul: "Memasukkannya ke Jalakarta",
      langkah: [
        {
          judul: "Buka **Website → Import WP**, pilih berkas .xml tadi, lalu klik **Ambil & Preview**.",
          gambar: { berkas: "1-pilih-berkas", alt: "Memilih berkas dari WordPress" },
        },
        {
          judul: "Periksa daftarnya, lalu klik **Mulai Import**.",
          teks: ["Belum ada yang tersimpan sampai tombol ini diklik. Artikel yang sudah ada akan dilewati."],
          gambar: { berkas: "2-periksa-isi", alt: "Daftar isi yang akan dipindahkan" },
        },
        {
          judul: "Tunggu sampai muncul **Import Selesai**.",
          teks: ["Jangan menutup halaman selama proses berjalan."],
          gambar: { berkas: "3-selesai", alt: "Hasil pemindahan" },
        },
      ],
    },
    {
      id: "batal",
      judul: "Kalau hasilnya tidak sesuai",
      teks: [
        "Klik **Batalkan Import Ini**. Semua isi yang baru dipindahkan disembunyikan dari website, tetapi tidak dihapus.",
      ],
    },
    {
      id: "tautan",
      judul: "Supaya tautan lama tetap jalan",
      teks: [
        "Samakan bentuk alamat artikel di [Memilih bentuk website](tampilan-website).",
      ],
    },
  ],
};
