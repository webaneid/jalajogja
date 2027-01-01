import type { Panduan } from "../../tipe";

export const menyiapkanAkunKeuangan: Panduan = {
  slug: "menyiapkan-akun-keuangan",
  judul: "Menyiapkan akun keuangan",
  ringkasan: "Dikerjakan sekali di awal, supaya setiap uang masuk dan keluar tercatat di tempat yang benar.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara organisasi yang baru mulai memakai menu Keuangan.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["chart of accounts", "mapping", "kas", "bank", "kode akun", "awal"],
  bagian: [
    {
      id: "kenapa",
      judul: "Kenapa harus dikerjakan dulu?",
      teks: [
        "Jalakarta membuat catatan jurnal secara otomatis setiap kali pembayaran dikonfirmasi. Untuk itu, aplikasi perlu tahu uang tunai masuk ke akun mana, transfer ke akun mana, dan seterusnya. Selama ini belum diatur, **pembayaran tidak bisa dikonfirmasi**.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Akun**.",
          teks: ["Daftar akun dasar sudah tersedia. Anda tidak perlu membuatnya dari nol."],
          gambar: { berkas: "1-daftar-akun", alt: "Halaman Akun berisi daftar akun keuangan" },
        },
        {
          judul: "Pilih akun untuk setiap baris di **Pengaturan Mapping Akun**.",
          teks: ["Contohnya, **Kas Tunai** untuk uang tunai dan **Bank** untuk uang di rekening. Ketik nama atau nomor akun untuk mencarinya."],
          gambar: { berkas: "2-pilih-akun", alt: "Mencari akun untuk rekening bank" },
        },
        {
          judul: "Klik **Simpan Mapping**.",
          gambar: { berkas: "3-simpan-mapping", alt: "Semua baris mapping sudah terisi" },
        },
        {
          judul: "Pastikan muncul tulisan **Mapping berhasil disimpan.**",
          gambar: { berkas: "4-tersimpan", alt: "Tanda bahwa mapping sudah tersimpan" },
        },
      ],
    },
    {
      id: "akun-baru",
      judul: "Menambah akun sendiri",
      teks: [
        "Perlu akun yang belum ada, misalnya Beban Konsumsi? Klik **Tambah Akun**, isi kode, jenis, dan namanya, lalu simpan.",
      ],
      gambar: { berkas: "5-akun-baru", alt: "Formulir menambah akun baru" },
    },
    {
      id: "jenis",
      judul: "Arti jenis akun",
      tabel: {
        kepala: ["Jenis", "Contoh"],
        baris: [
          ["Aset", "Uang tunai, uang di bank"],
          ["Kewajiban", "Dana titipan donasi, hutang"],
          ["Pendapatan", "Iuran, penjualan toko, tiket acara"],
          ["Beban", "Konsumsi, alat tulis, sewa tempat"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul pesan \"Konfigurasi mapping akun belum lengkap\"", solusi: "Masih ada baris yang kosong. Kembali ke halaman ini, isi semuanya, lalu simpan." },
      ],
    },
  ],
};
