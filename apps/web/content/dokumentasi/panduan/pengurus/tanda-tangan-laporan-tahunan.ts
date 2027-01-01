import type { Panduan } from "../../tipe";

export const tandaTanganLaporanTahunan: Panduan = {
  slug: "tanda-tangan-laporan-tahunan",
  judul: "Menandatangani Laporan Tahunan",
  ringkasan: "Ketua dan Sekretaris menandatangani secara digital, lalu laporannya terkunci.",
  diperbarui: "2027-01-02",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses ke Laporan Tahunan.",
  kataKunci: ["kirim ke pp", "ttd laporan", "kunci laporan", "cabut tanda tangan", "pengesahan"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka laporannya, lalu klik **Minta Tanda Tangan**.",
          teks: ["Selesaikan isiannya dulu. Peringatan \"belum lengkap\" tidak menghalangi Anda meminta tanda tangan."],
          gambar: { berkas: "1-minta-tanda-tangan", alt: "Tombol Minta Tanda Tangan" },
        },
        {
          judul: "Pastikan nama Ketua dan Sekretaris benar, lalu klik **Buat tautan tanda tangan**.",
          gambar: { berkas: "2-pilih-penanda", alt: "Memilih Ketua dan Sekretaris" },
        },
        {
          judul: "Klik **Salin tautan** di setiap nama, lalu kirim ke orangnya.",
          teks: ["Ia masuk dengan akunnya, membaca PDF, lalu klik **Tanda Tangani Laporan**. Coretan tangan boleh dilewati."],
          gambar: { berkas: "3-salin-tautan", alt: "Tombol Salin tautan untuk setiap penanda tangan" },
        },
        {
          judul: "Setelah ditandatangani, laporan terkunci.",
          gambar: { berkas: "4-terkunci", alt: "Laporan yang sudah ditandatangani" },
        },
      ],
    },
    {
      id: "kirim-pp",
      judul: "Mengirim ke PP IKPM",
      teks: [
        "Setelah Ketua dan Sekretaris menandatangani, muncul **Kirim ke PP**. Klik, lalu **Ya, kirim**. PP menerima salinan laporan itu, jadi tidak perlu dikirim terpisah ke dashboard mereka.",
        "Kalau laporan diubah dan ditandatangani ulang, klik **Kirim ulang**. Tombol ini baru muncul setelah IKPM Pusat memakai Jalakarta.",
      ],
    },
    {
      id: "ubah",
      judul: "Kalau ada yang perlu diubah",
      teks: [
        "Klik **Cabut tanda tangan**, perbaiki isinya, lalu minta tanda tangan lagi. PDF yang sudah dicetak tidak berlaku lagi, karena QR-nya ikut dihapus.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tertulis \"Belum ada susunan pengurus untuk periode laporan ini\"", solusi: "Buat dulu [periode kepengurusan](membuat-periode-kepengurusan) yang mencakup tahun laporan." },
        { masalah: "Tertulis \"Belum punya akun\"", solusi: "Bantu orang itu [mengaktifkan akunnya](kode-aktivasi-anggota)." },
      ],
    },
  ],
};
