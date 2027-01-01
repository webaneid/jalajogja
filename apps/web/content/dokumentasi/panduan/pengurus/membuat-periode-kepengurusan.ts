import type { Panduan } from "../../tipe";

export const membuatPeriodeKepengurusan: Panduan = {
  slug: "membuat-periode-kepengurusan",
  judul: "Membuat periode kepengurusan",
  ringkasan: "Menyiapkan masa jabatan pengurus, misalnya 2026–2028, sebelum mengisi divisi dan nama pengurus.",
  diperbarui: "2027-01-01",
  untuk: "Organisasi yang baru mulai memakai Jalakarta, atau yang akan berganti pengurus.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**.",
  kataKunci: ["masa jabatan", "masa bakti", "ganti pengurus", "periode baru", "kepengurusan", "arsip"],
  bagian: [
    {
      id: "lama-masa",
      judul: "Tentukan lama masa jabatan",
      teks: ["Cukup dilakukan sekali. Gunanya supaya tanggal selesai terisi otomatis setiap kali Anda membuat periode."],
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Pengaturan**, pilih lama masanya, lalu klik **Simpan**.",
          gambar: { berkas: "1-lama-masa", alt: "Pengaturan Masa Kepengurusan dengan pilihan 3 tahun dan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "buat",
      judul: "Buat periodenya",
      langkah: [
        {
          judul: "Pilih **Periode**, lalu klik **Periode Baru**.",
          gambar: { berkas: "2-daftar-periode", alt: "Daftar Periode Kepengurusan dengan tombol Periode Baru ditandai" },
        },
        {
          judul: "Isi nama dan tanggal mulainya, lalu klik **Buat periode**.",
          teks: [
            "Tanggal selesai terisi sendiri, tetapi tetap bisa diubah.",
            "Kalau susunan divisinya sama dengan periode lama, pilih periode itu di **Salin divisi dari**. Yang disalin hanya divisinya, bukan nama pengurusnya.",
          ],
          gambar: { berkas: "3-isi-periode", alt: "Formulir Periode Baru terisi Periode 2029–2031 dengan tombol Buat periode ditandai" },
        },
        {
          judul: "Periode siap diisi pengurus.",
          teks: ["Anda bisa mengisi pengurusnya dari sekarang, walaupun periodenya belum mulai."],
          gambar: { berkas: "4-periode-dibuat", alt: "Daftar Pengurus kosong untuk Periode 2029–2031 yang belum mulai" },
        },
      ],
    },
    {
      id: "status",
      judul: "Statusnya berganti sendiri",
      teks: ["Anda tidak perlu mengaktifkan apa pun. Status mengikuti tanggal hari ini."],
      poin: [
        "**Akan Datang**: tanggal mulainya belum tiba.",
        "**Aktif**: sedang berjalan.",
        "**Arsip**: sudah lewat. Datanya tetap tersimpan.",
      ],
      gambar: { berkas: "5-status", alt: "Periode 2029–2031 berstatus Akan Datang di atas periode aktif dan arsip" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul pesan tanggalnya bertumpuk", solusi: "Dua periode tidak boleh berjalan bersamaan. Ubah tanggal mulainya menjadi setelah periode yang disebut di pesan itu selesai." },
        { masalah: "Salah mengisi nama atau tanggal", solusi: "Di daftar periode, klik **Atur** pada barisnya, lalu perbaiki. Periode yang sedang aktif tidak bisa dihapus." },
      ],
    },
    {
      id: "lanjut",
      judul: "Langkah berikutnya",
      teks: ["Lanjutkan dengan [mengatur divisi](mengatur-divisi), lalu [menambah pengurus](menambah-pengurus)."],
    },
  ],
};
