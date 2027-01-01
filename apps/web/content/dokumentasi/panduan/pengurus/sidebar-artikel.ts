import type { Panduan } from "../../tipe";

export const sidebarArtikel: Panduan = {
  slug: "sidebar-artikel",
  judul: "Mengatur kolom samping artikel",
  ringkasan: "Menampilkan daftar artikel lain di samping tulisan yang sedang dibaca.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengelola website.",
  akses: "Ketua, atau pengurus dengan akses ke Website.",
  kataKunci: ["sidebar", "artikel populer", "widget"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Website → Pengaturan → Sidebar**, lalu klik **Tambah Section**.",
          gambar: { berkas: "1-tambah-section", alt: "Tombol Tambah Section" },
        },
        {
          judul: "Isi judul, pilih artikel yang ditampilkan dan jumlahnya, lalu klik **Simpan**.",
          teks: ["Pilihannya: terbaru, terpopuler, per kategori, atau per tag."],
          gambar: { berkas: "2-isi-section", alt: "Mengisi bagian kolom samping" },
        },
        {
          judul: "Kolomnya muncul di sebelah kanan artikel.",
          teks: ["Kolom ini hanya tampil di layar lebar, tidak di HP. Gambar ini diambil dari komputer."],
          gambar: { berkas: "3-hasilnya", alt: "Kolom samping di halaman artikel", hanyaKomputer: true },
        },
      ],
    },
  ],
};
