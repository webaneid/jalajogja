import type { Panduan } from "../../tipe";

export const menyetujuiPerubahanData: Panduan = {
  slug: "menyetujui-perubahan-data",
  judul: "Menyetujui perubahan data dari pengurus",
  ringkasan: "Pengurus bisa membantu mengubah data penting Anda, tetapi Anda yang memutuskan.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang menerima pemberitahuan perubahan data.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["persetujuan", "tolak", "data diubah", "keamanan"],
  bagian: [
    {
      id: "kapan",
      judul: "Kapan ini muncul",
      teks: [
        "Saat pengurus ingin mengubah nama, NIK, tanggal lahir, tahun lulus, atau kontak Anda. Datanya belum berubah sampai Anda setuju.",
      ],
    },
    {
      id: "langkah",
      judul: "Cara memutuskan",
      langkah: [
        {
          judul: "Masuk ke akun, lalu klik pemberitahuan **Ada perubahan data Anda yang menunggu persetujuan**.",
          teks: ["Di HP, buka menu lain dulu, misalnya **Edit Profil**, supaya pemberitahuannya terlihat penuh."],
          gambar: { berkas: "1-pemberitahuan", alt: "Pemberitahuan perubahan data di bagian atas halaman akun" },
        },
        {
          judul: "Bandingkan data lama dan data baru, lalu klik **Setujui** atau **Tolak**.",
          teks: ["Data lama dicoret. Nama pengurus yang mengajukan tertulis di atasnya."],
          gambar: { berkas: "2-periksa", alt: "Perbandingan nomor HP dan tanggal lahir dengan tombol Setujui dan Tolak ditandai" },
        },
      ],
    },
    {
      id: "curiga",
      judul: "Kalau Anda merasa janggal",
      teks: [
        "Klik **Tolak**, lalu hubungi pengurus lewat nomor yang Anda kenal. Hati-hati terutama kalau nomor HP atau email Anda yang diganti, karena keduanya dipakai untuk masuk ke akun.",
      ],
    },
  ],
};
