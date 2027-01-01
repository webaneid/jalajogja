import type { Panduan } from "../../tipe";

export const yangBisaDilakukan: Panduan = {
  slug: "yang-bisa-dilakukan",
  judul: "Apa saja yang bisa dilakukan?",
  ringkasan: "Daftar kemampuan Jalakarta, dikelompokkan menurut keperluannya.",
  diperbarui: "2027-01-01",
  untuk: "Calon pemakai dan pengurus yang ingin melihat gambaran lengkapnya.",
  akses: "Tidak perlu akun untuk membaca panduan ini.",
  kataKunci: ["fitur", "modul", "kemampuan", "menu", "daftar fitur"],
  bagian: [
    {
      id: "anggota",
      judul: "Untuk anggota",
      poin: [
        "Punya akun dan melengkapi data diri, usaha, profesi, atau lembaga pendidikannya",
        "Ditemukan anggota lain lewat direktori, dan saling menawarkan kerja sama",
        "Berbelanja, berdonasi, berqurban, dan mendaftar acara",
        "Menandatangani surat lewat HP",
      ],
    },
    {
      id: "pengurus",
      judul: "Untuk pengurus",
      tabel: {
        kepala: ["Keperluan", "Yang bisa dikerjakan"],
        baris: [
          ["Anggota", "Mendata, menyetujui pendaftar, impor dan ekspor Excel"],
          ["Pengurus", "Menyusun periode, divisi, dan hak akses"],
          ["Website", "Berita, halaman, menu, tampilan, dan pengumuman"],
          ["Administrasi", "Surat, tanda tangan digital, notulensi, dokumen"],
          ["Program", "Program kerja dan laporan tahunan"],
          ["Uang", "Pembayaran, pengeluaran, jurnal, laporan, dan voucher"],
          ["Kegiatan", "Donasi, acara, dan toko"],
        ],
      },
    },
    {
      id: "produsen",
      judul: "Untuk produsen",
      poin: [
        "Mengelola produk sendiri di toko organisasi",
        "Memproses pesanan, mencetak label, dan mengisi resi",
        "Mengajukan pencairan hasil penjualan",
      ],
    },
    {
      id: "catatan",
      judul: "Kenapa menu saya lebih sedikit?",
      teks: [
        "Menu yang terlihat tergantung hak akses Anda dan fitur yang diaktifkan organisasi. Lihat [Hak akses pengurus](hak-akses-pengurus).",
      ],
    },
  ],
};
