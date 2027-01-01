import type { Panduan } from "../../tipe";

export const membuatLaporanTahunan: Panduan = {
  slug: "membuat-laporan-tahunan",
  judul: "Membuat Laporan Tahunan",
  ringkasan: "Membuka laporan baru dengan susunan yang mengikuti pedoman Pimpinan Pusat IKPM.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris cabang dan forum.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses ke Laporan Tahunan.",
  kataKunci: ["laporan PP IKPM", "annual report", "LPJ", "laporan pertanggungjawaban"],
  bagian: [
    {
      id: "siapa",
      judul: "Untuk organisasi apa?",
      teks: [
        "Menu ini ada di organisasi berjenis **Cabang** dan **Forum**. Organisasi angkatan tidak memakainya.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Laporan Tahunan**, lalu klik **Buat Laporan**.",
          gambar: { berkas: "1-buat-laporan", alt: "Tombol Buat Laporan" },
        },
        {
          judul: "Isi tahun yang **dilaporkan**, lalu klik **Buat**.",
          teks: ["Kalau laporan 2026 disusun pada Januari 2027, isi 2026. Periodenya boleh diubah bila tidak tepat Januari sampai Desember."],
          gambar: { berkas: "2-tahun-dan-periode", alt: "Tahun pelaporan dan periodenya" },
        },
        {
          judul: "Laporan terbuka. Sebagian isinya sudah diambil dari data yang ada.",
          teks: ["Anggota, pengurus, surat, rapat, dan program kerja terisi sendiri kalau sebelumnya dicatat di Jalakarta."],
          gambar: { berkas: "3-halaman-laporan", alt: "Halaman Laporan Tahunan 2026" },
        },
        {
          judul: "Klik tulisan **hal belum lengkap** untuk melihat yang masih kosong.",
          teks: ["Klik salah satunya untuk langsung menuju bagian itu."],
          gambar: { berkas: "4-belum-lengkap", alt: "Daftar bagian yang belum lengkap" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Urutan berikutnya",
      poin: [
        "[Isi laporannya](mengisi-laporan-tahunan).",
        "[Pilih sampul](sampul-laporan-tahunan).",
        "[Minta tanda tangan](tanda-tangan-laporan-tahunan) Ketua dan Sekretaris.",
      ],
    },
  ],
};
