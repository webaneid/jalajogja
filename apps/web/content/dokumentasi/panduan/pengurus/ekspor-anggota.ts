import type { Panduan } from "../../tipe";

export const eksporAnggota: Panduan = {
  slug: "ekspor-anggota",
  judul: "Mengunduh data anggota ke Excel",
  ringkasan: "Memilih kolom yang dibutuhkan saja, lalu mengunduhnya sebagai berkas Excel.",
  diperbarui: "2027-01-02",
  untuk: "Pengurus yang membutuhkan daftar anggota untuk laporan atau kegiatan.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**.",
  kataKunci: ["export", "download", "unduh", "excel", "xlsx", "daftar", "cetak"],
  bagian: [
    {
      id: "unduh",
      judul: "Unduh datanya",
      langkah: [
        {
          judul: "Buka **Anggota**, pilih **Data Anggota**, lalu klik **Export**.",
          gambar: { berkas: "1-export", alt: "Halaman Data Anggota dengan tombol Export ditandai" },
        },
        {
          judul: "Centang kolom yang Anda butuhkan.",
          teks: ["Ambil seperlunya saja. Kolom bertanda **sensitif**, seperti NIK dan tanggal lahir, sebaiknya tidak dicentang kalau tidak benar-benar perlu."],
          gambar: { berkas: "2-pilih-kolom", alt: "Daftar kolom yang bisa diekspor, sebagian bertanda sensitif" },
        },
        {
          judul: "Centang pernyataan tanggung jawab, lalu klik **Unduh XLSX**.",
          teks: ["Nama Anda, waktu, dan kolom yang diambil akan dicatat."],
          gambar: { berkas: "3-setuju-unduh", alt: "Pernyataan tanggung jawab yang sudah dicentang dan tombol Unduh XLSX ditandai" },
        },
      ],
    },
    {
      id: "jaga",
      judul: "Jaga berkasnya",
      teks: ["Berkas ini berisi data pribadi orang lain."],
      poin: [
        "Jangan dibagikan ke grup WhatsApp.",
        "Kirim hanya kepada pengurus yang memang membutuhkan.",
        "Hapus setelah selesai dipakai.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol unduh tidak bisa diklik", solusi: "Centang dulu pernyataan tanggung jawabnya, dan pastikan minimal satu kolom dipilih. Pernyataan ini harus dicentang lagi setiap kali mengunduh." },
        { masalah: "Jumlah orangnya kurang dari yang saya kira", solusi: "Pendaftar yang belum disetujui memang tidak ikut." },
      ],
    },
    {
      id: "pusat",
      judul: "Khusus IKPM Pusat",
      poin: [
        "Daftar anggota bisa disaring per organisasi atau per PC IKPM, lalu diekspor.",
        "Menu **PC IKPM** dipakai untuk mengelola daftar PC dan melihat statistik anggotanya.",
      ],
    },
  ],
};
