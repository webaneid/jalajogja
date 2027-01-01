import type { Panduan } from "../../tipe";

export const sampulLaporanTahunan: Panduan = {
  slug: "sampul-laporan-tahunan",
  judul: "Memilih sampul Laporan Tahunan",
  ringkasan: "Pilih desain yang tersedia, atau pakai gambar buatan sendiri.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses ke Laporan Tahunan.",
  kataKunci: ["cover", "desain laporan", "PDF laporan"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka tab **Sampul**, lalu pilih desainnya.",
          teks: ["Hasilnya langsung terlihat di pratinjau. Warnanya mengikuti warna organisasi."],
          gambar: { berkas: "1-pilih-desain", alt: "Empat pilihan desain sampul" },
        },
        {
          judul: "Pilih foto dan isi teksnya, lalu klik **Simpan Sampul**.",
          teks: ["Tanpa memilih foto, yang dipakai adalah foto kegiatan pertama."],
          gambar: { berkas: "2-teks-sampul", alt: "Foto dan teks sampul" },
        },
        {
          judul: "Klik **Lihat PDF** untuk memeriksa seluruh laporan.",
          gambar: { berkas: "3-lihat-pdf", alt: "Tombol Lihat PDF" },
        },
      ],
    },
    {
      id: "sendiri",
      judul: "Memakai sampul sendiri",
      teks: [
        "Pilih **Sampul Sendiri**, lalu unggah gambarnya. Ukuran yang pas tertulis di layar. Logo dan tulisannya harus sudah ada di dalam gambar.",
      ],
    },
  ],
};
