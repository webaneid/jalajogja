import type { Panduan } from "../../tipe";

export const laporanKeuangan: Panduan = {
  slug: "laporan-keuangan",
  judul: "Melihat laporan keuangan",
  ringkasan: "Membuka ringkasan, laba rugi, arus kas, dan buku besar, lalu mengunduhnya.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara dan ketua.",
  akses: "Ketua, Sekretaris, Bendahara, atau pengurus yang boleh melihat Keuangan.",
  kataKunci: ["laba rugi", "arus kas", "buku besar", "neraca", "csv", "excel", "unduh", "rekap"],
  bagian: [
    {
      id: "ringkasan",
      judul: "Ringkasan cepat",
      teks: [
        "Buka **Keuangan → Dashboard** untuk melihat saldo dan pergerakan uang secara singkat.",
      ],
      gambar: { berkas: "1-dashboard", alt: "Dashboard keuangan" },
    },
    {
      id: "laporan",
      judul: "Membuat laporan",
      langkah: [
        {
          judul: "Buka **Keuangan → Laporan**, pilih jenis laporan dan tanggalnya, lalu klik **Generate Laporan**.",
          gambar: { berkas: "2-pilih-laporan", alt: "Pilihan jenis laporan dan tanggal" },
        },
        {
          judul: "Baca hasilnya, atau unduh filenya untuk dibuka di Excel.",
          gambar: { berkas: "3-laba-rugi", alt: "Laporan laba rugi" },
        },
      ],
    },
    {
      id: "jenis",
      judul: "Laporan mana yang dipakai?",
      tabel: {
        kepala: ["Laporan", "Menjawab pertanyaan"],
        baris: [
          ["Laba Rugi", "Berapa pendapatan dan beban, dan berapa selisihnya?"],
          ["Neraca Saldo", "Berapa saldo setiap akun saat ini?"],
          ["Laporan Arus Kas", "Berapa total uang masuk dan keluar pada periode ini?"],
          ["Arus Kas Bulanan", "Berapa uang masuk dan keluar tiap bulan?"],
          ["Buku Besar", "Apa saja isi satu akun tertentu, misalnya Bank?"],
        ],
      },
    },
    {
      id: "bulanan",
      judul: "Arus kas bulanan",
      gambar: { berkas: "4-arus-kas-bulanan", alt: "Laporan arus kas bulanan" },
    },
    {
      id: "buku",
      judul: "Buku besar",
      teks: [
        "Pilih dulu akun yang ingin dilihat.",
      ],
      gambar: { berkas: "5-buku-besar", alt: "Buku besar akun Bank" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Donasi tidak terlihat di Laba Rugi", solusi: "Memang begitu. Donasi adalah **dana titipan**, bukan pendapatan organisasi. Jumlahnya terlihat di halaman campaign dan di buku besar akun Dana Titipan." },
        { masalah: "Ada transaksi yang tidak muncul", solusi: "Periksa tanggalnya, lalu pastikan pemasukan sudah dikonfirmasi atau pengeluaran sudah ditandai dibayar." },
      ],
    },
  ],
};
