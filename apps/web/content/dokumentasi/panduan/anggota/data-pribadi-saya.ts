import type { Panduan } from "../../tipe";

export const dataPribadiSaya: Panduan = {
  slug: "data-pribadi-saya",
  judul: "Siapa yang bisa melihat data saya?",
  ringkasan: "Data mana yang tampil di website, siapa yang bisa membukanya, dan cara meminta salinan atau penghapusan.",
  diperbarui: "2027-01-01",
  untuk: "Semua pemilik akun.",
  akses: "Siapa saja boleh membaca.",
  kataKunci: ["privasi", "data pribadi", "hapus akun", "hapus data", "salinan data", "NIK", "keamanan"],
  bagian: [
    {
      id: "siapa",
      judul: "Siapa yang bisa melihat apa",
      teks: [
        "NIK dan alamat lengkap tidak pernah tampil di website.",
      ],
      tabel: {
        kepala: ["Siapa", "Yang bisa dilihat"],
        baris: [
          ["Semua orang di internet", "Yang tampil di website organisasi: nama, provinsi dan kabupaten, media sosial, serta kontak yang Anda centang **Publik**"],
          ["Pengurus organisasi Anda", "Data keanggotaan dan transaksi Anda di organisasi itu, sesuai tugasnya masing-masing"],
          ["Pengelola Jalakarta", "Hanya seperlunya, untuk menjalankan dan membantu layanan"],
        ],
      },
    },
    {
      id: "atur",
      judul: "Mengatur kontak yang tampil",
      langkah: [
        {
          judul: "Buka **Edit Profil** sampai halaman kontak, lalu hilangkan centang **Publik** pada kontak yang ingin disembunyikan.",
          teks: ["Gambarnya ada di [Melengkapi data diri](melengkapi-data-diri)."],
        },
        {
          judul: "Periksa hasilnya: buka **Anggota** di website, lalu klik nama Anda.",
          teks: ["Inilah yang dilihat orang lain."],
          gambar: { berkas: "1-dilihat-orang-lain", alt: "Data seorang anggota seperti terlihat oleh pengunjung website" },
        },
      ],
    },
    {
      id: "minta",
      judul: "Meminta salinan atau penghapusan data",
      teks: [
        "Salinan dan penghapusan belum bisa dilakukan sendiri dari akun.",
      ],
      langkah: [
        {
          judul: "Untuk data anggota, transaksi, atau surat, hubungi pengurus organisasi Anda.",
          teks: ["Organisasi yang menyimpan data itu."],
        },
        {
          judul: "Untuk akun Jalakarta, kirim email ke pengelola.",
          teks: ["Alamatnya ada di bagian **Kontak** di bawah halaman [Kebijakan Privasi](/privasi). Sebutkan nama, email akun, dan permintaan Anda."],
          gambar: { berkas: "2-hak-anda", alt: "Bagian Hak Anda di Kebijakan Privasi" },
        },
      ],
    },
    {
      id: "tetap",
      judul: "Yang mungkin tetap disimpan",
      teks: [
        "Catatan transaksi, keuangan, dan surat resmi bisa tetap disimpan sebagai arsip, sesuai aturan yang berlaku.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Data saya diubah orang lain", solusi: "Perubahan data penting oleh pengurus harus Anda setujui dulu. Lihat [Menyetujui perubahan data](menyetujui-perubahan-data)." },
        { masalah: "Saya curiga akun dipakai orang lain", solusi: "Segera [ganti password](lupa-password-akun), lalu beri tahu pengurus." },
      ],
    },
  ],
};
