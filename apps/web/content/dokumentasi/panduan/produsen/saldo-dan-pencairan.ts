import type { Panduan } from "../../tipe";

export const saldoDanPencairan: Panduan = {
  slug: "saldo-dan-pencairan",
  judul: "Melihat saldo dan mencairkan dana",
  ringkasan: "Uang penjualan Anda dikumpulkan di saldo, lalu ditransfer bendahara saat Anda memintanya.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["uang", "transfer", "rekening", "penarikan", "withdraw"],
  bagian: [
    {
      id: "kapan",
      judul: "Kapan uangnya bisa dicairkan?",
      teks: [
        "Setelah pembeli mengonfirmasi barangnya sampai. Kalau pembeli tidak mengonfirmasi, dananya terbuka sendiri 10 hari setelah dikirim.",
      ],
    },
    {
      id: "saldo",
      judul: "Melihat saldo",
      langkah: [
        {
          judul: "Buka **Saldo**.",
          teks: ["**Menunggu konfirmasi** belum bisa diminta. **Bisa dicairkan** sudah bisa."],
          gambar: { berkas: "1-saldo", alt: "Ringkasan saldo produsen" },
        },
        {
          judul: "Klik satu pesanan untuk melihat hitungannya.",
          teks: ["Terlihat harga yang dibayar pembeli, bagian organisasi, ongkir, dan hak Anda."],
          gambar: { berkas: "2-rincian", alt: "Laporan per pengiriman" },
        },
      ],
    },
    {
      id: "cair",
      judul: "Mencairkan dana",
      langkah: [
        {
          judul: "Buka **Pencairan**, isi rekening Anda, lalu klik **Simpan rekening**.",
          teks: ["Cukup sekali. Kalau nanti diganti, rekening baru berlaku 24 jam kemudian demi keamanan."],
          gambar: { berkas: "3-isi-rekening", alt: "Mengisi rekening tujuan" },
        },
        {
          judul: "Periksa rinciannya, lalu klik **Ajukan pencairan**.",
          gambar: { berkas: "4-ajukan", alt: "Rincian yang akan diajukan" },
        },
        {
          judul: "Klik **Ya, ajukan**.",
          teks: ["Semua saldo yang bisa dicairkan diajukan sekaligus."],
          gambar: { berkas: "5-konfirmasi", alt: "Konfirmasi pencairan" },
        },
        {
          judul: "Tunggu bendahara memprosesnya.",
          teks: ["Setelah ditransfer, bukti transfernya bisa dilihat di halaman ini."],
          gambar: { berkas: "6-diproses", alt: "Pengajuan pencairan yang sedang diproses" },
        },
      ],
    },
    {
      id: "aturan",
      judul: "Aturan yang perlu diketahui",
      poin: [
        "Jumlah minimal pencairan dan lama prosesnya ditulis di atas halaman **Pencairan**. Bawaannya Rp200.000 dan 3 hari kerja, tetapi pengurus bisa mengubahnya.",
        "Biaya transfer dipotong dari dana Anda.",
        "Ongkos kirim yang dibayar pembeli menjadi hak Anda.",
        "Kalau pesanan dikembalikan setelah dananya cair, jumlahnya dipotong dari pencairan berikutnya.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol Ajukan pencairan tidak bisa diklik", solusi: "Alasannya tertulis di bawah tombol, misalnya saldo belum cukup atau rekening belum diisi." },
        { masalah: "Ada dana yang ditahan", solusi: "Pengurus sedang memeriksa pesanan itu. Hubungi mereka." },
      ],
    },
  ],
};
