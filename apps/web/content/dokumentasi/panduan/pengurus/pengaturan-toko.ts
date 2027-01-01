import type { Panduan } from "../../tipe";

export const pengaturanToko: Panduan = {
  slug: "pengaturan-toko",
  judul: "Pengaturan toko",
  ringkasan: "Kategori, nomor WhatsApp toko, ambil sendiri, pembatalan otomatis, dan logo kurir.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola toko.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["kategori", "ambil sendiri", "pickup", "whatsapp", "batal otomatis", "logo kurir", "syarat produsen"],
  bagian: [
    {
      id: "kategori",
      judul: "Kategori produk",
      teks: [
        "Buka **Toko → Kategori**, lalu klik **Tambah Kategori**. Kategori membantu pembeli menyaring produk.",
      ],
      gambar: { berkas: "1-kategori", alt: "Daftar kategori produk" },
    },
    {
      id: "mitra-produsen",
      judul: "Mitra dan produsen",
      teks: [
        "Buka **Toko → Pengaturan**. Di bagian atas ada saklar untuk mengizinkan anggota mengajukan diri menjadi mitra atau produsen. Pengajuannya diperiksa di [Mengelola mitra](mengelola-mitra) dan [Mengelola produsen](mengelola-produsen).",
      ],
      gambar: { berkas: "2-mitra-dan-produsen", alt: "Saklar sistem mitra dan pengajuan produsen" },
    },
    {
      id: "informasi",
      judul: "Informasi toko dan ambil sendiri",
      teks: [
        "Isi nomor WhatsApp yang bisa dihubungi pembeli. Nyalakan **Ambil Sendiri** kalau pembeli boleh mengambil barang di tempat Anda, lalu isi lokasinya.",
      ],
      gambar: { berkas: "3-informasi-toko", alt: "Informasi toko dan lokasi ambil sendiri" },
    },
    {
      id: "batal",
      judul: "Pembatalan otomatis",
      teks: [
        "Kalau dinyalakan, pesanan yang tidak dibayar sampai lewat jatuh tempo akan dibatalkan sendiri dan stoknya kembali. Jangan lupa klik **Simpan Pengaturan**.",
      ],
      gambar: { berkas: "4-batal-otomatis", alt: "Saklar pembatalan otomatis" },
    },
    {
      id: "logo-syarat",
      judul: "Logo kurir dan syarat produsen",
      teks: [
        "Logo kurir tercetak di label pengiriman. **Syarat & Ketentuan Produsen** adalah perjanjian yang harus ditandatangani produsen sebelum memakai portalnya.",
      ],
      gambar: { berkas: "5-logo-kurir-dan-syarat", alt: "Logo kurir dan syarat produsen" },
    },
    {
      id: "hati-hati",
      judul: "Hati-hati saat menerbitkan syarat",
      teks: [
        "Setiap kali syarat baru diterbitkan, **semua** produsen terkunci dari portalnya sampai menandatangani ulang. Terbitkan hanya kalau isinya sudah final.",
      ],
    },
  ],
};
