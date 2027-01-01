import type { Panduan } from "../../tipe";

export const tampilanWebsite: Panduan = {
  slug: "tampilan-website",
  judul: "Memilih bentuk website",
  ringkasan: "Mengganti bagian atas dan bawah website, serta bentuk alamat artikel.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["header", "footer", "desain", "tema", "permalink"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan**. Anda langsung berada di tab **Tampilan**.",
          gambar: { berkas: "1-tab-tampilan", alt: "Tab Tampilan di Pengaturan Website" },
        },
        {
          judul: "Pilih bentuk **Header**, yaitu bagian atas website.",
          gambar: { berkas: "2-pilih-header", alt: "Pilihan bentuk header" },
        },
        {
          judul: "Pilih bentuk **Footer**, yaitu bagian bawah website, lalu klik **Simpan desain**.",
          gambar: { berkas: "3-pilih-footer", alt: "Pilihan bentuk footer dan tombol Simpan desain" },
        },
        {
          judul: "Buka website untuk melihat hasilnya.",
          teks: ["Coba juga dari HP, karena tampilannya berbeda."],
          gambar: { berkas: "5-hasilnya", alt: "Website dengan bentuk header yang baru" },
        },
      ],
    },
    {
      id: "alamat",
      judul: "Bentuk alamat artikel",
      langkah: [
        {
          judul: "Biarkan pilihan **Default**, kecuali Anda pindah dari WordPress.",
          teks: ["Kalau pindah dari WordPress, samakan bentuknya dengan website lama supaya tautan lama tetap bisa dibuka."],
          gambar: { berkas: "4-alamat-artikel", alt: "Pilihan bentuk alamat artikel" },
        },
      ],
    },
    {
      id: "lain",
      judul: "Mengganti warna dan logo",
      teks: [
        "Warna dan font ada di [Warna dan font](warna-dan-font). Logo ada di [Nama, logo, dan profil organisasi](profil-organisasi).",
      ],
    },
  ],
};
