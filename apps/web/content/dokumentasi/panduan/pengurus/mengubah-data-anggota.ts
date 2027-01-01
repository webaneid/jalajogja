import type { Panduan } from "../../tipe";

export const mengubahDataAnggota: Panduan = {
  slug: "mengubah-data-anggota",
  judul: "Mengubah data anggota",
  ringkasan: "Memperbaiki data anggota, dan apa yang terjadi bila anggotanya sudah punya akun sendiri.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola data anggota organisasi.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin mengubah data Anggota.",
  kataKunci: ["edit", "ganti", "perbaiki", "nomor hp", "alamat", "persetujuan", "hapus anggota"],
  bagian: [
    {
      id: "ubah",
      judul: "Ubah datanya",
      langkah: [
        {
          judul: "Buka data anggotanya, lalu klik **Edit**.",
          teks: ["Cara menemukannya ada di [Mencari dan menyaring anggota](mencari-menyaring-anggota)."],
          gambar: { berkas: "1-detail", alt: "Halaman detail Dewi Lestari dengan tombol Edit ditandai" },
        },
        {
          judul: "Pilih tab yang ingin diubah.",
          teks: ["Nomor HP dan alamat ada di tab **Kontak & Alamat**. Simpan dulu satu tab sebelum pindah ke tab lain, supaya isiannya tidak hilang."],
          gambar: { berkas: "2-tab", alt: "Halaman Edit Anggota dengan tab Kontak & Alamat ditandai" },
        },
        {
          judul: "Ubah isinya, lalu klik **Simpan** di bagian paling bawah.",
          teks: ["Tunggu sampai muncul tulisan **Data tersimpan**."],
          gambar: { berkas: "3-simpan", alt: "Bagian bawah tab Kontak & Alamat dengan tombol Simpan ditandai" },
        },
        {
          judul: "Klik **Kembali ke Detail** untuk memeriksa hasilnya.",
          gambar: { berkas: "4-hasil", alt: "Halaman detail Dewi Lestari setelah datanya diubah" },
        },
      ],
    },
    {
      id: "persetujuan",
      judul: "Kalau anggotanya sudah punya akun",
      teks: [
        "Data penting tidak langsung berubah. Anggotanya harus setuju dulu. Ini berlaku untuk nama, NIK, tanggal lahir, tahun lulus, nomor HP, WhatsApp, dan email.",
        "Selama menunggu, data lama tetap dipakai. Kirim tautannya dengan **Salin link** atau **Buka WhatsApp** supaya ia segera menjawab. Kalau salah ketik, klik **Batalkan permintaan**.",
      ],
      gambar: { berkas: "5-menunggu-persetujuan", alt: "Kotak kuning Menunggu persetujuan anggota di halaman detail Nur Aisyah" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul tulisan data sedang diedit orang lain", solusi: "Pengurus lain, atau anggotanya sendiri, sedang membuka halaman yang sama. Tunggu sampai ia selesai, lalu klik **Coba lagi**." },
        { masalah: "Muncul \"Nomor HP/WhatsApp itu sudah dipakai anggota atau akun lain\"", solusi: "Satu nomor hanya untuk satu orang. Periksa angkanya, atau minta nomor lain ke anggotanya." },
        { masalah: "Muncul pesan ada kolom yang wajib diisi", solusi: "Saat menyimpan, semua kolom wajib di tab itu ikut diperiksa, termasuk yang tidak Anda ubah. Lengkapi dulu kolom yang disebut di pesannya." },
        { masalah: "Apa yang terjadi kalau saya klik Hapus?", solusi: "Orang itu dikeluarkan dari organisasi Anda. Kalau hanya ingin menghentikan sementara di forum, pakai **Tangguhkan**." },
      ],
    },
  ],
};
