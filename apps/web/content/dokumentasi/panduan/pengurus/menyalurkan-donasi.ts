import type { Panduan } from "../../tipe";

export const menyalurkanDonasi: Panduan = {
  slug: "menyalurkan-donasi",
  judul: "Menyalurkan donasi",
  ringkasan: "Mencatat uang donasi yang sudah diberikan ke penerimanya, supaya sisa titipan terlihat jelas.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["penyaluran", "dana titipan", "pencairan donasi", "amanah"],
  bagian: [
    {
      id: "prinsip",
      judul: "Donasi itu titipan",
      teks: [
        "Uang donasi bukan milik organisasi, jadi dicatat sebagai **dana titipan**. Saat disalurkan, titipan itu berkurang dan tidak dihitung sebagai beban organisasi.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Pengeluaran → Catat Pengeluaran**, pilih **Penyaluran Donasi**, pilih campaign, isi jumlah dan penerimanya, lalu klik **Ajukan Pengeluaran**.",
          teks: ["Jumlah terkumpul dan yang sudah disalurkan terlihat di pilihan campaign."],
          gambar: { berkas: "1-penyaluran-donasi", alt: "Formulir penyaluran donasi" },
        },
        {
          judul: "Buka pengajuannya, klik **Setujui**, lalu klik **Tandai Sudah Dibayar** setelah uang diserahkan.",
          gambar: { berkas: "2-tandai-dibayar", alt: "Tombol Tandai Sudah Dibayar" },
        },
        {
          judul: "Periksa ringkasannya di halaman campaign.",
          teks: ["**Disalurkan** bertambah dan **Sisa Titipan** berkurang."],
          gambar: { berkas: "3-ringkasan-campaign", alt: "Ringkasan terkumpul, disalurkan, dan sisa titipan" },
        },
      ],
    },
  ],
};
