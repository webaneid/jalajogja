import type { Panduan } from "../../tipe";

export const mengelolaDokumen: Panduan = {
  slug: "mengelola-dokumen",
  judul: "Menyimpan dokumen organisasi",
  ringkasan: "Satu tempat untuk SOP, pedoman, dan berkas penting, lengkap dengan versi lamanya.",
  diperbarui: "2027-01-02",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses ke Dokumen.",
  kataKunci: ["arsip", "SOP", "AD ART", "file", "PDF", "versi"],
  bagian: [
    {
      id: "kategori",
      judul: "Membuat kategori",
      langkah: [
        {
          judul: "Buka **Dokumen → Kategori**, ketik namanya, lalu klik **Tambah Kategori**.",
          gambar: { berkas: "1-kategori", alt: "Menambah kategori dokumen" },
        },
      ],
    },
    {
      id: "unggah",
      judul: "Mengunggah dokumen",
      langkah: [
        {
          judul: "Buka **Semua Dokumen**, lalu klik **Tambah Dokumen**.",
          gambar: { berkas: "2-tambah-dokumen", alt: "Tombol Tambah Dokumen" },
        },
        {
          judul: "Isi judul, pilih berkas, tentukan siapa yang boleh melihat, lalu klik **Simpan Dokumen**.",
          teks: ["Berkasnya PDF, DOCX, atau DOC, paling besar 20 MB. Lebih nyaman dikerjakan dari komputer, karena formulirnya sempit di HP."],
          gambar: { berkas: "3-isi-dokumen", alt: "Formulir dokumen baru" },
        },
        {
          judul: "Dokumen tersimpan.",
          gambar: { berkas: "4-halaman-dokumen", alt: "Halaman dokumen yang baru diunggah" },
        },
      ],
    },
    {
      id: "visibilitas",
      judul: "Siapa yang bisa melihat?",
      tabel: {
        kepala: ["Pilihan", "Yang bisa membuka"],
        baris: [
          ["Internal", "Hanya pengguna organisasi yang sudah masuk"],
          ["Publik", "Siapa pun, tanpa masuk"],
        ],
      },
    },
    {
      id: "hati-hati",
      judul: "Periksa dulu sebelum memilih Publik",
      teks: [
        "Jangan memilih **Publik** untuk dokumen yang memuat nomor HP, alamat, NIK, atau rekening seseorang.",
      ],
    },
    {
      id: "versi",
      judul: "Mengganti dengan versi baru",
      langkah: [
        {
          judul: "Buka dokumennya, tulis apa yang berubah, lalu klik **Upload Versi Baru**.",
          gambar: { berkas: "5-versi-baru", alt: "Catatan versi dan tombol unggah" },
        },
        {
          judul: "Versi terbaru langsung dipakai. Versi lama tetap tersimpan.",
          teks: ["Klik ikon panah melingkar di versi lama untuk memakainya kembali."],
          gambar: { berkas: "6-riwayat-versi", alt: "Riwayat versi dokumen" },
        },
      ],
    },
    {
      id: "dari-pusat",
      judul: "Dokumen dari IKPM Pusat",
      teks: [
        "Dokumen kiriman Pusat masuk ke kategori **Dari IKPM Pusat** dengan sifat **Internal**, disertai pemberitahuan di lonceng. Anda boleh memublikasikannya lewat **Edit**, kecuali dikunci Pusat.",
      ],
    },
    {
      id: "kirim-pusat",
      judul: "Khusus IKPM Pusat: mengirim dokumen ke tenant",
      poin: [
        "Buka dokumennya, di bagian **Kirim ke Tenant** pilih **Semua tenant** atau beberapa, lalu klik **Kirim**. Bisa dilakukan Ketua, Sekretaris, atau owner.",
        "Supaya tujuan terisi otomatis, atur **Tujuan kirim bawaan** di kategorinya.",
        "Centang **Hanya untuk internal** bila dokumen tidak boleh dipublikasikan tenant.",
        "Setelah mengunggah versi baru, klik **Kirim** lagi. Menghapus dokumen di Pusat tidak menghapus salinan di tenant.",
      ],
    },
  ],
};
