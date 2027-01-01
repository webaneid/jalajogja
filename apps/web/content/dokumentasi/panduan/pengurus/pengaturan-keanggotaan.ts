import type { Panduan } from "../../tipe";

export const pengaturanKeanggotaan: Panduan = {
  slug: "pengaturan-keanggotaan",
  judul: "Pengaturan keanggotaan",
  ringkasan: "Mengatur cara orang mendaftar, nomor anggota, grup WhatsApp, dan data yang tampil di website.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengatur aturan pendaftaran organisasi.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**.",
  kataKunci: ["pendaftaran", "syarat", "iuran", "nomor anggota", "grup whatsapp", "direktori", "persetujuan"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      teks: ["Panduan ini memakai contoh organisasi jenis **forum**. Di cabang dan angkatan, pilihannya lebih sedikit karena keanggotaannya mengikuti data cabang atau tahun lulus."],
    },
    {
      id: "pendaftaran",
      judul: "Atur pendaftaran",
      langkah: [
        {
          judul: "Buka **Anggota**, lalu pilih **Pengaturan**.",
          teks: ["Tulis syarat atau penjelasan di **Informasi Pendaftaran**. Teks ini dibaca calon anggota sebelum mendaftar. Kalau ada iuran, pilih produk atau donasinya di bawahnya."],
          gambar: { berkas: "1-pengaturan", alt: "Halaman Pengaturan keanggotaan, tab Pendaftaran" },
        },
        {
          judul: "Tentukan apakah pendaftar harus disetujui dulu.",
          teks: ["Kalau kotaknya dicentang, pendaftar baru menunggu keputusan pengurus. Kalau tidak, mereka langsung menjadi anggota."],
          gambar: { berkas: "2-persetujuan-nomor", alt: "Pilihan persetujuan pengurus dan Nomor Anggota Forum ditandai" },
        },
        {
          judul: "Kalau perlu, aktifkan **Nomor Anggota Forum**, pilih formatnya, lalu klik **Simpan**.",
          teks: ["Format baru hanya berlaku untuk anggota yang bergabung setelahnya. Nomor lama tidak berubah."],
          gambar: { berkas: "3-format-nomor", alt: "Empat pilihan format nomor anggota dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "grup-whatsapp",
      judul: "Pasang tautan grup WhatsApp",
      langkah: [
        {
          judul: "Tempel tautan undangan grup, lalu klik **Simpan** di bawahnya.",
          teks: [
            "Hanya anggota aktif yang melihat tombol untuk bergabung.",
            "Di WhatsApp, nyalakan **Setujui peserta baru** supaya admin grup bisa memeriksa setiap orang yang masuk.",
          ],
          gambar: { berkas: "4-grup-whatsapp", alt: "Kolom tautan grup WhatsApp dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "direktori",
      judul: "Pilih data yang ditampilkan",
      langkah: [
        {
          judul: "Klik tab **Direktori**, hapus centang yang tidak dibutuhkan, lalu klik **Simpan**.",
          teks: ["Data yang sudah ada tidak dihapus, hanya disembunyikan. Namanya juga bisa diganti, misalnya **Usaha** menjadi **UMKM**."],
          gambar: { berkas: "5-direktori", alt: "Tab Direktori berisi pilihan modul Usaha, Pesantren, dan Profesional" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Kolom No. ID Forum masih kosong", solusi: "Nomor Anggota Forum belum diaktifkan, atau anggotanya belum disetujui." },
        { masalah: "Pengaturan sudah diisi tetapi tidak berubah", solusi: "Di tab Pendaftaran ada dua tombol **Simpan**: satu untuk aturan pendaftaran, satu lagi untuk grup WhatsApp. Klik yang sesuai." },
      ],
    },
  ],
};
