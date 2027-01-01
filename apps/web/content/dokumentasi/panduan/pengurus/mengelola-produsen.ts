import type { Panduan } from "../../tipe";

export const mengelolaProdusen: Panduan = {
  slug: "mengelola-produsen",
  judul: "Mengelola produsen",
  ringkasan: "Menerima pengajuan anggota yang ingin menjual produknya sendiri, atau menambahkan produsen langsung.",
  diperbarui: "2027-01-01",
  untuk: "Ketua atau pengurus yang mengelola toko dan anggota.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Anggota dan akses ke Toko untuk menyetujui pengajuan.",
  kataKunci: ["pengajuan", "bagi hasil", "supplier", "pemasok", "kurasi"],
  bagian: [
    {
      id: "apa",
      judul: "Apa itu produsen?",
      teks: [
        "Produsen adalah pemilik barang yang dijual di toko organisasi. Ia mengurus produk dan pengirimannya lewat **Portal Produsen**, dan organisasi mendapat bagi hasil dari setiap penjualan.",
      ],
    },
    {
      id: "pengajuan",
      judul: "Menyetujui pengajuan",
      langkah: [
        {
          judul: "Buka **Toko → Pengajuan**, lalu klik **Tinjau**.",
          teks: ["Angka di menu menunjukkan jumlah pengajuan yang menunggu."],
          gambar: { berkas: "1-daftar-pengajuan", alt: "Daftar pengajuan produsen" },
        },
        {
          judul: "Baca data pemohon, usahanya, dan contoh produknya.",
          gambar: { berkas: "2-baca-pengajuan", alt: "Isi pengajuan produsen" },
        },
        {
          judul: "Klik **Setujui…**, isi bagi hasil yang disepakati, lalu klik **Ya, Setujui**.",
          teks: ["Bagi hasil adalah bagian untuk organisasi dari harga jual. Kalau tidak cocok, klik **Tolak…** dan tulis alasannya."],
          gambar: { berkas: "3-setujui", alt: "Kolom bagi hasil dan tombol Ya, Setujui" },
        },
        {
          judul: "Pemohon langsung menjadi produsen dan bisa membuka Portal Produsen.",
          teks: ["Awalnya ia bisa memasang 3 produk. Batas ini bisa dinaikkan dari daftar produsen."],
          gambar: { berkas: "4-daftar-produsen", alt: "Daftar produsen" },
        },
      ],
    },
    {
      id: "sendiri",
      judul: "Menambah produsen tanpa pengajuan",
      teks: [
        "Di **Toko → Produsen**, klik **Tambah Produsen**. Pilih **Dari Anggota**, atau **Custom** untuk yang bukan anggota. Produsen Custom tidak punya akses portal, jadi produknya diurus pengurus.",
      ],
      gambar: { berkas: "5-tambah-sendiri", alt: "Formulir menambah produsen" },
    },
    {
      id: "buka",
      judul: "Membuka pendaftaran",
      teks: [
        "Pengajuan hanya bisa dikirim kalau **Buka Pengajuan Produsen** menyala. Letaknya di [Pengaturan toko](pengaturan-toko).",
      ],
    },
  ],
};
