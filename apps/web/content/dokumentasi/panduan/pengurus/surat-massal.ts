import type { Panduan } from "../../tipe";

export const suratMassal: Panduan = {
  slug: "surat-massal",
  judul: "Mengirim surat ke banyak orang",
  ringkasan: "Satu surat, banyak penerima. Setiap orang mendapat salinan dengan namanya sendiri.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["mail merge", "bulk", "undangan massal", "salinan", "email massal"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buat suratnya dulu seperti [surat keluar biasa](membuat-surat-keluar), lalu klik **Tambah Penerima**.",
          gambar: { berkas: "1-tambah-penerima", alt: "Tombol Tambah Penerima di halaman surat" },
        },
        {
          judul: "Centang nama-nama penerimanya.",
          teks: ["Pakai tab **Dari Kontak** untuk penerima yang bukan anggota."],
          gambar: { berkas: "2-pilih-penerima", alt: "Memilih penerima dari daftar anggota" },
        },
        {
          judul: "Pilih cara penomorannya, lalu klik **Generate Salinan Surat**.",
          teks: ["**Nomor sama** cocok untuk undangan. Pilih **Nomor baru** kalau setiap surat harus punya nomor sendiri."],
          gambar: { berkas: "3-pilih-nomor", alt: "Pilihan nomor surat dan tombol pembuat salinan" },
        },
        {
          judul: "Salinannya muncul di bawah surat induk.",
          teks: ["Tanda tangan di surat induk berlaku untuk semua salinannya."],
          gambar: { berkas: "4-salinan-surat", alt: "Daftar salinan surat untuk tiga penerima" },
        },
      ],
    },
    {
      id: "tombol",
      judul: "Mengirim dan mencetak",
      tabel: {
        kepala: ["Tombol", "Kegunaan"],
        baris: [
          ["Kirim Email ke Semua", "Mengirim surat ke email setiap penerima"],
          ["Generate Semua PDF", "Membuat PDF semua salinan untuk dicetak"],
          ["Tandai Semua Terkirim", "Mengubah status semua salinan"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Nomor atau penerima salinan ingin diubah", solusi: "Hapus salinannya, lalu tambahkan lagi penerimanya." },
        { masalah: "Ada penerima yang tidak mendapat email", solusi: "Periksa emailnya di data anggota atau kontak surat." },
      ],
    },
  ],
};
