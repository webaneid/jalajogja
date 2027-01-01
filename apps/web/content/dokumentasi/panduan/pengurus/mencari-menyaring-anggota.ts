import type { Panduan } from "../../tipe";

export const mencariMenyaringAnggota: Panduan = {
  slug: "mencari-menyaring-anggota",
  judul: "Mencari dan menyaring anggota",
  ringkasan: "Menemukan satu orang dengan cepat, atau menampilkan anggota dengan status tertentu saja.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola data anggota organisasi.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin melihat data Anggota.",
  kataKunci: ["cari", "filter", "saring", "status", "daftar", "detail", "belum klaim akun"],
  bagian: [
    {
      id: "cari",
      judul: "Cari satu orang",
      langkah: [
        {
          judul: "Buka **Anggota**, pilih **Data Anggota**, ketik di kotak pencarian, lalu klik **Cari**.",
          teks: ["Anda bisa mengetik nama, nomor stambuk, atau nomor anggota. Sebagian nama pun boleh, misalnya \"salsa\" untuk Maryam Salsabila."],
          gambar: { berkas: "1-kotak-cari", alt: "Kotak pencarian berisi kata salsa dan tombol Cari ditandai di halaman Data Anggota" },
        },
        {
          judul: "Klik **Reset** untuk menampilkan semua anggota lagi.",
          gambar: { berkas: "2-hasil-cari", alt: "Hasil pencarian menampilkan satu anggota dengan tombol Reset ditandai" },
        },
      ],
    },
    {
      id: "saring",
      judul: "Saring menurut status",
      langkah: [
        {
          judul: "Klik salah satu tombol status di bawah kotak pencarian.",
          teks: ["Contohnya **Pending Claim**, yaitu anggota yang datanya sudah ada tetapi belum punya akun. Pilihan statusnya bisa berbeda, tergantung jenis organisasi."],
          gambar: { berkas: "3-saring-status", alt: "Daftar anggota yang disaring dengan status Pending Claim" },
        },
        {
          judul: "Klik nama anggota untuk melihat data lengkapnya.",
          teks: ["Data dibagi dalam beberapa tab: **Ringkasan**, **Pendidikan**, **Usaha**, **Pesantren**, dan **Profesional**."],
          gambar: { berkas: "4-detail-anggota", alt: "Halaman detail Ahmad Zulkifli berisi identitas dan data keanggotaan" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Namanya tidak ketemu", solusi: "Coba ketik sebagian namanya saja, karena ejaannya bisa berbeda. Pastikan juga saringan statusnya ada di **Semua**." },
        { masalah: "Bingung dengan arti statusnya", solusi: "Penjelasan tiap status ada di [Arti istilah](arti-istilah)." },
      ],
    },
  ],
};
