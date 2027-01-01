import type { Panduan } from "../../tipe";

export const profilOrganisasi: Panduan = {
  slug: "profil-organisasi",
  judul: "Mengisi nama, logo, dan profil organisasi",
  ringkasan: "Dipakai di website, surat, email, dan hasil pencarian Google.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["logo", "favicon", "tagline", "nama organisasi", "zona waktu"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Umum** dan periksa nama organisasinya.",
          gambar: { berkas: "1-nama-organisasi", alt: "Halaman Pengaturan Umum" },
        },
        {
          judul: "Isi tagline dan deskripsi singkat, lalu pilih logonya.",
          teks: ["Deskripsi 2–3 kalimat tampil di bagian bawah website. Logo paling bagus berupa PNG dengan latar transparan."],
          gambar: { berkas: "2-tagline-dan-logo", alt: "Tagline, deskripsi, dan logo" },
        },
        {
          judul: "Pilih **Favicon** dan zona waktu, lalu klik **Simpan**.",
          teks: ["Favicon adalah gambar kecil di tab browser. Pakai gambar persegi, minimal 512 × 512 piksel. Kalau kosong, logo yang dipakai."],
          gambar: { berkas: "3-favicon-dan-zona-waktu", alt: "Favicon, zona waktu, dan tombol Simpan" },
        },
        {
          judul: "Logo muncul di website.",
          gambar: { berkas: "4-di-website", alt: "Logo di bagian atas website" },
        },
      ],
    },
  ],
};
