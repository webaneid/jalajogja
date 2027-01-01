import type { Panduan } from "../../tipe";

export const seoWebsite: Panduan = {
  slug: "seo-website",
  judul: "Supaya website mudah ditemukan di Google",
  ringkasan: "Melengkapi hal-hal yang dibaca Google dan gambar yang muncul saat tautan dibagikan.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["SEO", "Google", "judul halaman", "gambar share", "WhatsApp preview"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan → SEO**, lalu lihat **Kesehatan SEO**.",
          teks: ["Tanda oranye berarti ada yang belum lengkap. Biasanya cukup melengkapi [deskripsi dan logo organisasi](profil-organisasi)."],
          gambar: { berkas: "1-kesehatan-seo", alt: "Daftar hal yang perlu dilengkapi" },
        },
        {
          judul: "Pilih **Gambar share bawaan**, lalu klik **Simpan**.",
          teks: ["Gambar ini muncul saat tautan website dibagikan di WhatsApp. Ukuran idealnya 1200 × 630 piksel."],
          gambar: { berkas: "2-gambar-bagikan", alt: "Gambar yang dipakai saat tautan dibagikan" },
        },
        {
          judul: "Buka **Judul per halaman** untuk mengganti judul halaman tertentu.",
          teks: ["Bagian ini tidak wajib. Judul bawaannya sudah bisa dipakai."],
          gambar: { berkas: "3-judul-per-halaman", alt: "Daftar judul setiap halaman" },
        },
        {
          judul: "Klik gambar pensil, isi judul dan deskripsinya, lalu klik **Simpan**.",
          gambar: { berkas: "4-ubah-judul", alt: "Mengubah judul dan deskripsi halaman" },
        },
      ],
    },
    {
      id: "sabar",
      judul: "Berapa lama sampai muncul di Google?",
      teks: [
        "Bisa beberapa hari sampai beberapa minggu. Yang paling membantu adalah menulis artikel secara rutin dan [mendaftarkan website ke Google Search Console](pelacakan-website).",
      ],
    },
  ],
};
