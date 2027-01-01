import type { Panduan } from "../../tipe";

export const rekeningDanQris: Panduan = {
  slug: "rekening-dan-qris",
  judul: "Mengisi rekening dan QRIS",
  ringkasan: "Rekening tujuan yang dilihat orang saat membayar, berdonasi, atau mendaftar event.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan bendahara.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["bank", "transfer", "kode unik", "pembayaran", "nomor rekening"],
  bagian: [
    {
      id: "rekening",
      judul: "Menambah rekening",
      langkah: [
        {
          judul: "Buka **Pengaturan → Pembayaran**, klik **Tambah Rekening**, isi datanya, lalu klik **Simpan Rekening**.",
          teks: ["Periksa nomornya dua kali. Uang dari semua pembayaran akan masuk ke sini."],
          gambar: { berkas: "1-tambah-rekening", alt: "Mengisi rekening bank" },
        },
      ],
    },
    {
      id: "kategori",
      judul: "Memilih kategori",
      teks: [
        "Kategori menentukan rekening mana yang muncul.",
      ],
      tabel: {
        kepala: ["Kategori", "Muncul di"],
        baris: [
          ["Umum (semua modul)", "Semua pembayaran yang tidak punya rekening khusus"],
          ["Toko", "Belanja di toko"],
          ["Donasi / Infaq", "Donasi"],
        ],
      },
    },
    {
      id: "qris",
      judul: "Menambah QRIS",
      langkah: [
        {
          judul: "Klik **Tambah QRIS**, isi namanya, unggah gambar QRIS dari bank, lalu klik **Simpan QRIS**.",
          teks: ["Sistem membaca kode di gambarnya. Kalau berhasil, jumlah bayar terisi otomatis saat dipindai. Gambar harus jelas dan tidak terpotong."],
          gambar: { berkas: "2-tambah-qris", alt: "Mengunggah gambar QRIS" },
        },
      ],
    },
    {
      id: "kode-unik",
      judul: "Kode unik",
      langkah: [
        {
          judul: "Biarkan **Kode Unik Transaksi** menyala.",
          teks: ["Sistem menambahkan Rp 100–999 pada setiap tagihan. Bendahara jadi mudah mencocokkan transfer dengan orangnya."],
          gambar: { berkas: "3-kode-unik", alt: "Saklar kode unik transaksi" },
        },
      ],
    },
    {
      id: "penting",
      judul: "Yang perlu diketahui",
      teks: [
        "Pembayaran tidak lunas otomatis. Bendahara tetap [memeriksa bukti bayarnya](memverifikasi-pembayaran).",
      ],
    },
  ],
};
