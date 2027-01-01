import type { Panduan } from "../../tipe";

export const pelacakanWebsite: Panduan = {
  slug: "pelacakan-website",
  judul: "Memasang Google Analytics dan Search Console",
  ringkasan: "Supaya Anda tahu berapa orang yang berkunjung dan kata apa yang mereka cari.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["Google Analytics", "GA4", "GTM", "Meta Pixel", "sitemap", "statistik pengunjung"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan → Pelacakan**.",
          teks: ["Buat dulu akunnya di layanan yang ingin dipakai. Semuanya gratis."],
          gambar: { berkas: "1-kolom-kode", alt: "Kolom kode pelacakan" },
        },
        {
          judul: "Tempel kodenya di kolom yang sesuai, lalu klik **Simpan**.",
          teks: ["Cukup kodenya saja, misalnya G-XXXXXXXXXX. Tidak perlu menempel potongan program."],
          gambar: { berkas: "2-isi-kode", alt: "Kode Google Analytics sudah diisi" },
        },
        {
          judul: "Untuk Search Console, salin **URL Sitemap** lalu tempel di menu **Sitemaps** di Google Search Console.",
          gambar: { berkas: "3-alamat-sitemap", alt: "Alamat sitemap dengan tombol Salin" },
        },
      ],
    },
    {
      id: "pilih",
      judul: "Mana yang perlu diisi?",
      teks: [
        "Kalau bingung, isi dua yang pertama saja.",
      ],
      tabel: {
        kepala: ["Layanan", "Gunanya"],
        baris: [
          ["Google Search Console", "Mendaftarkan website ke Google dan melihat kata pencariannya"],
          ["Google Analytics 4", "Menghitung pengunjung"],
          ["Google Tag Manager", "Untuk yang sudah terbiasa. Hanya jalan di domain sendiri"],
          ["Meta Pixel", "Hanya perlu kalau beriklan di Facebook atau Instagram"],
          ["Bing Webmaster", "Mendaftarkan website ke Bing"],
        ],
      },
    },
  ],
};
