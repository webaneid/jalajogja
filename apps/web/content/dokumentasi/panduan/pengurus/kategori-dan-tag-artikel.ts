import type { Panduan } from "../../tipe";

export const kategoriDanTagArtikel: Panduan = {
  slug: "kategori-dan-tag-artikel",
  judul: "Mengatur kategori dan tag",
  ringkasan: "Supaya pembaca mudah mencari artikel sejenis.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["kategori berita", "label", "tag", "kelompok"],
  bagian: [
    {
      id: "beda",
      judul: "Apa bedanya?",
      poin: [
        "**Kategori** adalah kelompok besar, misalnya Berita atau Kegiatan. Satu artikel punya satu kategori.",
        "**Tag** adalah kata kunci, misalnya kelas usaha. Satu artikel boleh punya banyak tag.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Kategori**, tulis nama kategori, lalu klik **Tambah**.",
          teks: ["Pilihan **Tanpa parent** bisa diganti dengan kategori lain kalau Anda ingin membuat kategori di dalam kategori."],
          gambar: { berkas: "1-kategori-baru", alt: "Kolom nama kategori baru" },
        },
        {
          judul: "Kategori baru siap dipilih saat menulis artikel.",
          teks: ["Gambar pensil untuk mengubah nama, gambar tempat sampah untuk menghapus."],
          gambar: { berkas: "2-tersimpan", alt: "Daftar kategori" },
        },
        {
          judul: "Untuk tag, buka tab **Tag**.",
          teks: ["Tag juga bisa dibuat langsung saat menulis artikel."],
          gambar: { berkas: "3-tag", alt: "Tab Tag" },
        },
      ],
    },
  ],
};
