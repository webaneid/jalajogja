import type { Panduan } from "../../tipe";

export const mengajukanDiri: Panduan = {
  slug: "mengajukan-diri",
  judul: "Mengajukan diri menjadi produsen",
  ringkasan: "Titipkan produk buatan Anda di toko organisasi. Pengurus memeriksa pengajuannya dulu.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang punya produk buatan sendiri.",
  akses: "Anggota yang sudah masuk ke akunnya.",
  kataKunci: ["daftar produsen", "jualan", "menjual produk", "bagi hasil", "supplier"],
  bagian: [
    {
      id: "siapkan",
      judul: "Yang perlu disiapkan",
      poin: [
        "[Data usaha](mengisi-data-usaha) yang sudah diisi di akun Anda.",
        "Foto dan harga minimal satu produk.",
        "Nama dan nomor WhatsApp orang yang mengurus pesanan.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Di halaman akun Anda, klik **Daftar Menjadi Produsen**.",
          gambar: { berkas: "0-buka-formulir", alt: "Kartu Daftar Menjadi Produsen di halaman akun" },
        },
        {
          judul: "Pilih usahanya, lalu isi nama brand dan ceritanya.",
          teks: ["Centang pernyataan bahwa produknya buatan sendiri, bukan barang orang lain yang dijual ulang."],
          gambar: { berkas: "1-usaha-dan-brand", alt: "Memilih usaha dan mengisi brand" },
        },
        {
          judul: "Isi bagi hasil yang Anda tawarkan dan contoh produknya.",
          teks: ["Bagi hasil adalah bagian dari harga jual untuk organisasi. Kalau Anda menulis 10%, dari penjualan Rp100.000 organisasi menerima Rp10.000. Pengurus bisa menyesuaikannya saat menyetujui."],
          gambar: { berkas: "2-bagi-hasil-dan-contoh", alt: "Bagi hasil dan contoh produk" },
        },
        {
          judul: "Isi penanggung jawab, jumlah tim, kesanggupan waktu, dan kota asal pengiriman.",
          gambar: { berkas: "3-operasional", alt: "Isian operasional pesanan" },
        },
        {
          judul: "Tambahkan foto proses produksi atau izin usaha kalau ada, lalu klik **Kirim Pengajuan**.",
          teks: ["Belum selesai? Klik **Simpan Draf** dan lanjutkan nanti."],
          gambar: { berkas: "4-kirim", alt: "Tombol Kirim Pengajuan" },
        },
        {
          judul: "Tunggu kabar lewat email.",
          teks: ["Selama belum diputuskan, Anda masih bisa membatalkannya."],
          gambar: { berkas: "5-menunggu", alt: "Pengajuan yang sedang ditinjau" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tidak ada tombol Daftar Menjadi Produsen", solusi: "Organisasi Anda belum menerima produsen baru. Tanyakan ke pengurusnya." },
        { masalah: "Belum ada usaha yang bisa dipilih", solusi: "Isi dulu [data usaha](mengisi-data-usaha) Anda." },
        { masalah: "Pengajuan ditolak", solusi: "Baca alasannya di halaman yang sama, perbaiki, lalu ajukan lagi." },
      ],
    },
  ],
};
