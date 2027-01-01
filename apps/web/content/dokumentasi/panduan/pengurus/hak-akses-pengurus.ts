import type { Panduan } from "../../tipe";

export const hakAksesPengurus: Panduan = {
  slug: "hak-akses-pengurus",
  judul: "Hak akses pengurus",
  ringkasan: "Siapa boleh melihat dan mengubah apa di dashboard.",
  diperbarui: "2027-01-01",
  untuk: "Semua pengurus yang ingin tahu batas aksesnya, dan ketua yang membagi tugas.",
  akses: "Semua pengurus boleh membaca. Yang bisa memberi peran kepada pengurus hanya **Owner**, **Ketua**, dan **Sekretaris**.",
  kataKunci: ["role", "peran", "izin", "permission", "tidak bisa buka", "menu hilang", "ikut divisi", "role kustom"],
  bagian: [
    {
      id: "tingkat",
      judul: "Lima tingkat izin",
      poin: [
        "**Tidak**: menunya tidak bisa dibuka.",
        "**Lihat**: boleh membaca, tidak bisa mengubah.",
        "**Sendiri**: hanya bisa mengurus data yang ia buat sendiri.",
        "**Edit**: boleh menambah dan mengubah.",
        "**Full**: boleh semuanya, termasuk menghapus.",
      ],
    },
    {
      id: "tabel",
      judul: "Izin tiap peran",
      teks: ["**Owner** dan **Ketua** punya izin Full di semua menu. Peran lain seperti ini:"],
      tabel: {
        kepala: ["Menu", "Sekretaris", "Bendahara"],
        baris: [
          ["Anggota", "Full", "Tidak"],
          ["Pengurus", "Full", "Lihat"],
          ["Website", "Full", "Tidak"],
          ["Media", "Full", "Lihat"],
          ["Pengumuman", "Full", "Sendiri"],
          ["Surat", "Full", "Sendiri"],
          ["Notulensi", "Full", "Full"],
          ["Dokumen", "Full", "Lihat"],
          ["Event", "Full", "Lihat"],
          ["Keuangan", "Lihat", "Full"],
          ["Donasi", "Lihat", "Lihat"],
          ["Toko", "Lihat", "Lihat"],
          ["Laporan Tahunan", "Full", "Edit"],
        ],
      },
    },
    {
      id: "peran-lain",
      judul: "Di luar tabel ini",
      poin: [
        "**Program Kerja** tidak ada di tabel, karena izinnya mengikuti jabatan seseorang di divisinya.",
        "**Ikut Divisi**: izinnya mengikuti divisi tempat ia bertugas. Cara mengaturnya ada di [Mengatur divisi dan hak aksesnya](mengatur-divisi).",
        "**Role Kustom**: peran yang izinnya Anda tentukan sendiri, khusus untuk staf. Caranya ada di [Menambah staf](menambah-staf).",
      ],
    },
    {
      id: "lihat-di-aplikasi",
      judul: "Melihatnya di aplikasi",
      teks: ["Halaman ini hanya bisa dibuka oleh Owner dan Ketua."],
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Pengaturan**, lalu klik tab **Role Kustom**.",
          teks: ["Klik **Lihat akses** di sebelah nama perannya."],
          gambar: { berkas: "1-role-bawaan", alt: "Daftar role bawaan Owner, Ketua, Sekretaris, dan Bendahara dengan tombol Lihat akses ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Saya dikembalikan ke halaman utama saat membuka sebuah menu", solusi: "Peran Anda tidak punya izin untuk menu itu. Hubungi Ketua kalau Anda memang membutuhkannya." },
        { masalah: "Muncul tulisan Anda hanya bisa melihat modul ini", solusi: "Izin Anda untuk menu itu adalah **Lihat**. Anda bisa membaca semuanya, tetapi perubahan tidak akan tersimpan." },
      ],
    },
  ],
};
