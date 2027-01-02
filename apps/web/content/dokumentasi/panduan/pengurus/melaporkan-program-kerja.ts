import type { Panduan } from "../../tipe";

export const melaporkanProgramKerja: Panduan = {
  slug: "melaporkan-program-kerja",
  judul: "Melaporkan pelaksanaan program kerja",
  ringkasan: "Catat kegiatan yang sudah berjalan langsung dari programnya. Laporannya otomatis masuk ke Laporan Tahunan.",
  diperbarui: "2027-01-02",
  untuk: "Pengurus divisi yang menjalankan program.",
  akses: "Pengurus divisi pemilik program, Ketua, dan Sekretaris. Programnya harus sudah [disahkan](mengesahkan-program-kerja).",
  kataKunci: ["realisasi", "laporan kegiatan", "terlaksana", "LPJ", "bukti kegiatan", "tautkan"],
  bagian: [
    {
      id: "isi",
      judul: "Mengisi laporan",
      langkah: [
        {
          judul: "Buka programnya, turun ke **Laporan Pelaksanaan**, lalu klik **Tambah laporan**.",
          gambar: { berkas: "1-tambah-laporan", alt: "Bagian Laporan Pelaksanaan dengan tombol Tambah laporan ditandai" },
        },
        {
          judul: "Isi nama kegiatan, tanggal, jumlah hadir, dan capaiannya.",
          teks: ["Bagian inilah yang masuk ke Laporan Tahunan, sesuai tanggalnya."],
          gambar: { berkas: "2-ringkasan", alt: "Ringkasan kegiatan yang sudah diisi" },
        },
        {
          judul: "Pilih kesesuaian dengan target, lalu isi kendala dan anggaran yang terpakai.",
          teks: ["Tulis angka yang benar-benar dikeluarkan, bukan rencananya."],
          gambar: { berkas: "3-evaluasi-dan-anggaran", alt: "Isian evaluasi dan realisasi anggaran" },
        },
        {
          judul: "Tambahkan cerita singkat, foto, atau berita dari website kalau ada.",
          gambar: { berkas: "4-dokumentasi", alt: "Bagian Dokumentasi untuk cerita, foto, dan berita" },
        },
        {
          judul: "Klik **Simpan**.",
          gambar: { berkas: "5-simpan", alt: "Tombol Simpan di bawah formulir" },
        },
        {
          judul: "Setelah tersimpan, unggah berkas laporan lengkapnya kalau ada.",
          teks: ["PDF atau DOCX, paling besar 9 MB."],
          gambar: { berkas: "6-berkas-dan-verifikasi", alt: "Bagian Berkas Laporan Lengkap dan tombol Verifikasi" },
        },
      ],
    },
    {
      id: "verifikasi",
      judul: "Memverifikasi laporan",
      teks: [
        "Owner, Ketua, atau Sekretaris membuka laporannya, memeriksa isinya, lalu klik **Verifikasi**.",
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Laporan muncul di halaman program, lengkap dengan jumlah pelaksanaannya. Klik laporannya untuk mengubah.",
      ],
      gambar: { berkas: "7-hasil", alt: "Daftar laporan pelaksanaan di halaman program" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol Tambah laporan tidak ada", solusi: "Programnya belum disahkan, sudah dibatalkan, atau bukan milik divisi Anda." },
        { masalah: "Kegiatannya sudah telanjur dicatat di Laporan Tahunan", solusi: "Jangan dicatat dua kali. Minta Ketua atau Sekretaris memilihnya di **Kegiatan yang Sudah Ada** pada halaman program." },
      ],
    },
    {
      id: "dari-event",
      judul: "Kalau kegiatannya berupa acara",
      poin: [
        "Di halaman program, klik **Buat Event**. Acara itu tertaut ke programnya.",
        "Setelah acara, klik **Laporkan dari event ini**. Nama, tanggal, tempat, dan jumlah peserta sudah terisi; capaian dan kesesuaian target diisi sendiri.",
      ],
    },
  ],
};
