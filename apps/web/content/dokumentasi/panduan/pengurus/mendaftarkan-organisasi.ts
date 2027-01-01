import type { Panduan } from "../../tipe";

export const mendaftarkanOrganisasi: Panduan = {
  slug: "mendaftarkan-organisasi",
  judul: "Mendaftarkan organisasi ke Jalakarta",
  ringkasan: "Untuk PC IKPM, forum, atau marhalah yang belum punya dashboard. Pengajuan diperiksa dulu sebelum aktif.",
  diperbarui: "2027-01-01",
  untuk: "Ketua atau sekretaris yang ditugasi organisasi.",
  akses: "Siapa saja yang punya akun Jalakarta dan berwenang mewakili organisasi.",
  kataKunci: ["daftar organisasi", "buat tenant", "pengajuan", "cabang", "forum", "marhalah", "SK"],
  bagian: [
    {
      id: "siapkan",
      judul: "Yang perlu disiapkan",
      teks: [
        "Berkas bisa berupa PDF (paling besar 5 MB) atau foto (paling besar 8 MB). Untuk marhalah, contoh suratnya tersedia di formulir dan tinggal disalin.",
        "Kalau punya SK, lampirkan sejak awal. Setelah pengajuan dikirim, berkas tidak bisa ditambahkan, kecuali Anda diminta memperbaiki.",
      ],
      tabel: {
        kepala: ["Jenis organisasi", "Berkasnya"],
        baris: [
          ["PC IKPM (Cabang)", "SK dari PP IKPM, boleh dikosongkan"],
          ["Forum", "SK dari PP IKPM, boleh dikosongkan"],
          ["Marhalah (Angkatan)", "Surat pernyataan Ketua Marhalah, wajib"],
        ],
      },
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **jalakarta.com**. Belum punya akun? Klik **Daftar**.",
          teks: ["Anda bisa mendaftar dengan Google atau dengan email. Kalau dengan email, buka tautan yang dikirim untuk melanjutkan.", "Anggota yang sudah punya akun di website organisasi lain tidak perlu membuat akun baru."],
          gambar: { berkas: "1-halaman-depan", alt: "Halaman depan Jalakarta dengan tombol Daftar" },
        },
        {
          judul: "Masuk dengan Google, atau dengan email dan kata sandi.",
          gambar: { berkas: "2-masuk", alt: "Halaman masuk Jalakarta" },
        },
        {
          judul: "Di bagian **Daftarkan organisasi**, klik **Isi formulir**.",
          teks: ["Kalau yang muncul tulisan \"Verifikasi email Anda lebih dulu\", ikuti bagian **Kalau diminta memverifikasi email** di bawah."],
          gambar: { berkas: "3-akun-saya", alt: "Halaman akun dengan tombol Isi formulir" },
        },
        {
          judul: "Pilih jenis organisasi, lalu isi nama, alamat web, dan jabatan Anda.",
          teks: ["**Alamat web** menjadi alamat website organisasi, misalnya jalakarta.com/forum-petani. Pakai huruf kecil, angka, dan tanda hubung, paling panjang 20 karakter."],
          gambar: { berkas: "4-isi-formulir", alt: "Formulir pendaftaran organisasi" },
        },
        {
          judul: "Lampirkan berkasnya, centang pernyataan, lalu klik **Kirim pengajuan**.",
          gambar: { berkas: "5-kirim-pengajuan", alt: "Bagian bawah formulir dengan tombol Kirim pengajuan" },
        },
        {
          judul: "Pengajuan Anda tercatat dan menunggu diperiksa.",
          teks: ["Buka halaman ini kapan saja untuk melihat perkembangannya."],
          gambar: { berkas: "6-menunggu", alt: "Pengajuan berstatus Menunggu pemeriksaan" },
        },
      ],
    },
    {
      id: "verifikasi-email",
      judul: "Kalau diminta memverifikasi email",
      teks: ["Cukup sekali. Gunanya memastikan email itu milik Anda."],
      langkah: [
        {
          judul: "Klik **Kirim tautan verifikasi**.",
          gambar: { berkas: "8-kirim-tautan", alt: "Halaman akun dengan tombol Kirim tautan verifikasi" },
        },
        {
          judul: "Buka email Anda, lalu klik tautannya.",
          teks: ["Tautan berlaku 1 jam. Kalau tidak ada, periksa folder spam. Bukalah di HP atau komputer tempat Anda sedang masuk."],
        },
        {
          judul: "Klik **Verifikasi email saya**.",
          teks: ["Setelah itu tombol **Isi formulir** muncul."],
          gambar: { berkas: "9-verifikasi-email", alt: "Halaman Verifikasi email dengan tombol Verifikasi email saya" },
        },
      ],
    },
    {
      id: "perbaiki",
      judul: "Kalau diminta memperbaiki",
      langkah: [
        {
          judul: "Baca catatannya, klik **Perbaiki**, lengkapi yang kurang, lalu kirim lagi.",
          gambar: { berkas: "7-perlu-diperbaiki", alt: "Pengajuan yang perlu diperbaiki beserta catatannya" },
        },
      ],
    },
    {
      id: "status",
      judul: "Arti status pengajuan",
      tabel: {
        kepala: ["Status", "Artinya"],
        baris: [
          ["Menunggu pemeriksaan", "Belum diperiksa pengelola"],
          ["Perlu diperbaiki", "Ada yang kurang. Baca catatannya"],
          ["Sedang diproses", "Dashboard sedang disiapkan"],
          ["Disetujui", "Dashboard siap dipakai dan Anda menjadi pemiliknya"],
          ["Ditolak", "Alasannya tertulis di catatan"],
        ],
      },
    },
    {
      id: "lanjut",
      judul: "Setelah disetujui",
      teks: [
        "Masuk ke dashboard, lalu ikuti urutan di [Mulai dari mana](mulai-dari-mana).",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Nama PC IKPM saya tidak ada di daftar", solusi: "PC IKPM yang sudah terdaftar tidak ditampilkan lagi. Hubungi pengurusnya untuk meminta akses, jangan mendaftar ulang." },
        { masalah: "Muncul \"Data akun Anda perlu diperiksa pengelola\"", solusi: "Nomor HP atau email Anda bentrok dengan data anggota yang sudah ada. Hubungi pengelola Jalakarta lewat email yang tertulis di situ, jangan membuat akun baru." },
        { masalah: "Tautan verifikasi tidak berhasil", solusi: "Pastikan Anda sudah masuk dengan akun yang sama, lalu buka tautannya lagi. Kalau sudah lewat 1 jam, minta tautan baru." },
        { masalah: "Alamat web ditolak", solusi: "Alamat itu sudah dipakai atau tidak boleh dipakai. Coba nama lain, misalnya dengan nama kota." },
      ],
    },
  ],
};
