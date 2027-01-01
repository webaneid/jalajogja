import type { Panduan } from "../../tipe";

export const membuatCampaign: Panduan = {
  slug: "membuat-campaign",
  judul: "Membuat program donasi",
  ringkasan: "Membuat halaman penggalangan dana (campaign) lengkap dengan gambar dan target.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola donasi.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Donasi.",
  kataKunci: ["campaign", "galang dana", "infaq", "zakat", "wakaf", "qurban", "sedekah"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Donasi → Campaign**, lalu klik **Campaign Baru**.",
          gambar: { berkas: "1-campaign-baru", alt: "Tombol Campaign Baru" },
        },
        {
          judul: "Isi judul dan ceritanya.",
          teks: ["Jelaskan untuk apa uangnya dan siapa yang menerima."],
          gambar: { berkas: "2-judul-dan-deskripsi", alt: "Judul dan deskripsi campaign" },
        },
        {
          judul: "Klik **Pilih gambar cover**, unggah fotonya, lalu klik **Pilih**.",
          gambar: { berkas: "3-pilih-gambar", alt: "Jendela memilih gambar" },
        },
        {
          judul: "Isi target bila ada.",
          teks: ["Target, nominal tetap, dan tanggal berakhir boleh dikosongkan."],
          gambar: { berkas: "4-target", alt: "Kolom target dan nominal" },
        },
        {
          judul: "Ubah status dari **Draft** menjadi **Aktif**, lalu klik **Buat Campaign**.",
          teks: ["Selama masih Draft, halamannya belum bisa dilihat umum."],
          gambar: { berkas: "5-aktifkan-dan-simpan", alt: "Status Aktif dan tombol Buat Campaign" },
        },
        {
          judul: "Lihat hasilnya di website.",
          gambar: { berkas: "8-di-website", alt: "Halaman donasi yang dilihat donatur" },
        },
      ],
    },
    {
      id: "qurban",
      judul: "Khusus qurban",
      teks: [
        "Pilih jenis **Qurban**, simpan, lalu buka lagi campaign-nya. Di sana ada **Konfigurasi Hewan Qurban** untuk mengatur harga, stok, dan patungan sapi.",
      ],
      gambar: { berkas: "6-hewan-qurban", alt: "Pengaturan harga dan stok hewan qurban" },
    },
    {
      id: "pengaturan",
      judul: "Pilihan nominal dan biaya sembelih",
      teks: [
        "Tombol nominal cepat (misalnya Rp50.000) dan biaya penyembelihan diatur di **Donasi → Pengaturan**. Berlaku untuk semua campaign.",
      ],
      gambar: { berkas: "7-pengaturan", alt: "Pengaturan donasi" },
    },
  ],
};
