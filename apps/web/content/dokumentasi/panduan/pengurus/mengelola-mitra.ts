import type { Panduan } from "../../tipe";

export const mengelolaMitra: Panduan = {
  slug: "mengelola-mitra",
  judul: "Mengelola mitra toko",
  ringkasan: "Menyetujui atau menolak anggota yang ingin berjualan, dan menghentikan mitra yang bermasalah.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus toko.",
  akses: "Pengurus dengan izin mengubah **Toko**.",
  kataKunci: ["mitra", "seller", "setujui", "suspend", "pengajuan jualan"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      teks: [
        "Nyalakan dulu sistem mitra dan isi komisinya di [Pengaturan toko](pengaturan-toko). Cara mendaftar dari sisi anggota ada di [Mendaftar jadi mitra toko](menjadi-mitra).",
      ],
    },
    {
      id: "periksa",
      judul: "Memeriksa pengajuan",
      langkah: [
        {
          judul: "Buka **Toko → Mitra**, baca usaha dan catatannya, lalu klik **Setujui**.",
          teks: ["Anggota langsung bisa mulai menambah produk."],
          gambar: { berkas: "1-pengajuan", alt: "Daftar pengajuan mitra dengan tombol Setujui ditandai" },
        },
        {
          judul: "Belum cocok? Klik **Tolak**, tulis alasannya, lalu klik **Tolak Pengajuan**.",
          teks: ["Di komputer, geser tabelnya ke kanan kalau tombol **Tolak** terpotong.", "Beri tahu anggotanya langsung, misalnya lewat WhatsApp. Tidak ada pesan yang terkirim otomatis."],
          gambar: { berkas: "2-tolak", alt: "Jendela Tolak Pengajuan berisi alasan" },
        },
      ],
    },
    {
      id: "hentikan",
      judul: "Menghentikan mitra",
      langkah: [
        {
          judul: "Buka tab **Mitra Aktif**, lalu klik **Suspend**.",
          gambar: { berkas: "3-mitra-aktif", alt: "Tab Mitra Aktif dengan tombol Suspend ditandai" },
        },
        {
          judul: "Tulis alasannya, lalu klik **Suspend Mitra**.",
          teks: ["Mitra melihat alasan ini di halaman akunnya."],
          gambar: { berkas: "4-suspend", alt: "Jendela Suspend Mitra berisi alasan" },
        },
        {
          judul: "Masalahnya sudah selesai? Klik **Aktifkan**.",
          gambar: { berkas: "5-aktifkan-lagi", alt: "Mitra yang dihentikan dengan tombol Aktifkan ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Mitra yang baru disetujui belum ada di tab Mitra Aktif", solusi: "Muat ulang halamannya." },
        { masalah: "Tidak ada pengajuan yang masuk", solusi: "Periksa saklar mitra di [Pengaturan toko](pengaturan-toko). Anggota juga harus sudah mengisi data usaha." },
      ],
    },
  ],
};
