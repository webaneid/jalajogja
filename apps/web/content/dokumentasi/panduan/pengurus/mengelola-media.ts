import type { Panduan } from "../../tipe";

export const mengelolaMedia: Panduan = {
  slug: "mengelola-media",
  judul: "Mengelola gambar dan berkas",
  ringkasan: "Semua gambar yang pernah diunggah ada di satu tempat, jadi tidak perlu mengunggah dua kali.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengunggah gambar.",
  akses: "Pengurus dengan akses ke Media. Menghapus butuh akses penuh.",
  kataKunci: ["media library", "foto", "unggah", "upload", "gambar"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Media**, lalu klik **Upload**.",
          teks: ["Bisa beberapa berkas sekaligus. Dari komputer, berkas juga bisa diseret ke halaman ini."],
          gambar: { berkas: "1-pustaka-media", alt: "Halaman Media dengan tombol Upload" },
        },
        {
          judul: "Berkas baru muncul paling depan.",
          gambar: { berkas: "2-berhasil-diunggah", alt: "Gambar baru di Media" },
        },
        {
          judul: "Klik gambarnya untuk menulis keterangan.",
          teks: ["**Alt Text** menjelaskan isi gambar untuk Google dan pembaca tunanetra. Keterangan tersimpan sendiri."],
          gambar: { berkas: "3-keterangan-gambar", alt: "Panel keterangan gambar" },
        },
        {
          judul: "Untuk menghapus, centang gambarnya lalu klik **Hapus**.",
          teks: ["Pastikan gambarnya tidak sedang dipakai di artikel atau produk."],
          gambar: { berkas: "4-hapus", alt: "Gambar yang dicentang dan tombol Hapus" },
        },
      ],
    },
    {
      id: "tips",
      judul: "Supaya website tetap cepat",
      poin: [
        "Gambar otomatis dikecilkan untuk website, jadi foto dari HP boleh langsung dipakai.",
        "Pakai foto sendiri atau foto yang boleh digunakan bebas.",
      ],
    },
  ],
};
