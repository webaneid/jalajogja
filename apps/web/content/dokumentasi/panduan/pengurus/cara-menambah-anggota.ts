import type { Panduan } from "../../tipe";

export const caraMenambahAnggota: Panduan = {
  slug: "cara-menambah-anggota",
  judul: "Cara menambah anggota",
  ringkasan: "Mendaftarkan satu anggota baru dari dashboard, mulai dari data diri, kontak, sampai riwayat pendidikan.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola data anggota organisasi.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**. Pengurus lain bisa juga, asalkan diberi izin mengubah data Anggota.",
  kataKunci: ["daftar", "input", "tambah orang", "anggota baru", "stambuk", "pending claim", "data ganda"],
  bagian: [
    {
      id: "siapkan",
      judul: "Yang perlu disiapkan",
      teks: ["Formulirnya terdiri dari tiga bagian. Siapkan data berikut supaya sekali duduk langsung selesai:"],
      poin: [
        "Nama lengkap, jenis kelamin, tanggal lahir, dan tempat lahir",
        "Tahun lulus KMI atau tahun keluar dari Gontor",
        "Profesi, status wali santri, dan PC IKPM Cabang",
        "Nomor HP, nomor WhatsApp, dan email",
        "Alamat tempat tinggal, minimal sampai kecamatan",
      ],
    },
    {
      id: "buka-formulir",
      judul: "Buka formulir",
      langkah: [
        {
          judul: "Di menu kiri, klik **Anggota**, lalu pilih **Data Anggota**.",
          teks: ["Di HP, ketuk ikon tiga garis di pojok kiri atas dulu untuk membuka menu."],
        },
        {
          judul: "Cari nama orangnya di kotak pencarian, lalu klik **Cari**.",
          teks: ["Pastikan ia belum terdaftar. Kalau NIK tidak diisi, aplikasi tidak memberi peringatan saat orang yang sama dimasukkan dua kali."],
        },
        {
          judul: "Klik **Tambah Anggota**.",
          gambar: { berkas: "1-daftar-anggota", alt: "Halaman Data Anggota dengan tombol Tambah Anggota ditandai kotak merah" },
        },
      ],
    },
    {
      id: "data-identitas",
      judul: "Isi data identitas",
      langkah: [
        {
          judul: "Isi kolom yang bertanda bintang merah.",
          teks: [
            "Untuk **Tempat Lahir**, ketik beberapa huruf nama kabupaten atau kota, lalu **klik salah satu pilihan yang muncul**. Mengetik saja belum cukup.",
            "Foto, NIK, dan nomor stambuk boleh dikosongkan dan diisi nanti.",
          ],
          gambar: { berkas: "2-data-identitas", alt: "Formulir Tambah Anggota Baru bagian Data Identitas yang sudah terisi nama, stambuk, jenis kelamin, tanggal lahir, dan tempat lahir" },
        },
        {
          judul: "Lengkapi sisanya, lalu klik **Simpan & Lanjutkan**.",
          teks: ["Tulis tahun lulus lengkap empat angka, misalnya 2010. Khusus lulusan 1999, pilih juga **1999 Awal** atau **1999 Akhir**."],
          gambar: { berkas: "3-simpan-identitas", alt: "Bagian bawah Data Identitas dengan tombol Simpan & Lanjutkan ditandai kotak merah" },
        },
      ],
    },
    {
      id: "kontak-alamat",
      judul: "Isi kontak dan alamat",
      langkah: [
        {
          judul: "Isi **Nomor HP**, **Nomor WhatsApp**, dan **Email**.",
          teks: [
            "Nomor WhatsApp otomatis mengikuti nomor HP. Kalau berbeda, hapus centang **Sama dengan nomor HP**.",
            "Centang **Publik** hanya bila anggota setuju kontaknya dilihat semua orang. Bila tidak dicentang, kontak itu tidak ditampilkan di website.",
          ],
          gambar: { berkas: "4-data-kontak", alt: "Bagian Data Kontak berisi nomor HP, nomor WhatsApp, email, dan kotak centang Publik" },
        },
        {
          judul: "Pilih **Status Domisili**, lalu isi alamatnya.",
          teks: ["Pilih berurutan: provinsi, kabupaten atau kota, lalu kecamatan. Setelah itu isi **Alamat Detail**. Desa, kode pos, dan media sosial boleh dikosongkan."],
          gambar: { berkas: "5-alamat", alt: "Bagian Alamat Domisili yang sudah terisi provinsi, kabupaten, kecamatan, dan alamat detail" },
        },
        { judul: "Klik **Simpan & Lanjutkan** di bagian paling bawah." },
      ],
    },
    {
      id: "pendidikan",
      judul: "Isi riwayat pendidikan",
      teks: ["Bagian ini boleh dilewati. Kalau belum ada datanya, langsung klik **Selesai**."],
      langkah: [
        {
          judul: "Klik **Tambah Riwayat Pendidikan**, lalu isi jenjang dan nama sekolahnya.",
          teks: ["Untuk pendidikan di Gontor, centang **Ini adalah Pondok Modern Gontor**, lalu pilih kampusnya."],
        },
        {
          judul: "Klik **Selesai**.",
          gambar: { berkas: "6-pendidikan", alt: "Bagian Riwayat Pendidikan dengan tombol Selesai ditandai kotak merah" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Halaman **Edit Anggota** terbuka. Di sini Anda bisa memeriksa lagi datanya, atau menambahkan data usaha, pesantren, dan profesional lewat tab di atas. Kalau tidak ada yang perlu diubah, Anda sudah selesai.",
        "Anggota baru langsung muncul di **Data Anggota**. Di organisasi jenis forum, statusnya **Pending Claim**. Artinya ia sudah terdaftar, tetapi belum punya akun untuk masuk sendiri.",
      ],
      gambar: { berkas: "7-hasil", alt: "Anggota baru Rizki Maulana muncul di Data Anggota dengan status Pending Claim" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        {
          masalah: "Tombol Tambah Anggota atau menu Anggota tidak ada",
          solusi: "Akun Anda belum punya izin. Bendahara, misalnya, memang tidak melihat menu **Anggota**. Minta bantuan Owner, Ketua, atau Sekretaris.",
        },
        {
          masalah: "Muncul pesan tempat lahir wajib dipilih, padahal sudah diketik",
          solusi: "Ketik lagi nama kabupaten atau kotanya, tunggu daftarnya muncul, lalu klik salah satu. Kalau lahir di luar Indonesia, pilih **Luar Negeri**.",
        },
        {
          masalah: "Muncul pesan tahun lulus harus 4 digit",
          solusi: "Tulis tahunnya lengkap, misalnya 1999, bukan 99.",
        },
        {
          masalah: "Terlanjur keluar sebelum selesai",
          solusi: "Jangan isi dari awal lagi, nanti datanya ganda. Begitu Anda menekan **Simpan & Lanjutkan** di bagian pertama, anggota itu sudah tersimpan. Cari namanya di **Data Anggota**, lalu lanjutkan lewat halaman editnya.",
        },
      ],
    },
  ],
};
