import type { Panduan } from "../../tipe";

export const menjadiMitra: Panduan = {
  slug: "menjadi-mitra",
  judul: "Mendaftar jadi mitra toko",
  ringkasan: "Menitipkan jualan usaha Anda di toko organisasi.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang sudah mengisi [data usaha](mengisi-data-usaha).",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["jualan", "seller", "komisi", "titip jual"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mendaftar",
      langkah: [
        {
          judul: "Di halaman akun, buka **Mitra**, baca syaratnya, lalu klik **Daftar Menjadi Mitra**.",
          teks: ["Di sini tertulis komisi dan batas jumlah produk. Angkanya ditentukan oleh organisasi."],
          gambar: { berkas: "1-daftar", alt: "Syarat mitra dengan tombol Daftar Menjadi Mitra ditandai" },
        },
        {
          judul: "Pilih usaha dan kota asal pengiriman, tulis keterangan, lalu klik **Kirim Pengajuan Mitra**.",
          teks: ["Kota asal dipakai menghitung ongkos kirim, jadi pilih tempat barangnya berada."],
          gambar: { berkas: "2-isi-pengajuan", alt: "Formulir pengajuan mitra dengan tombol kirim ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Pengajuan diperiksa pengurus. Selama menunggu, Anda masih bisa membatalkannya.",
      ],
      gambar: { berkas: "3-menunggu", alt: "Tanda bahwa pengajuan sedang diproses" },
    },
  ],
};
