import type { Panduan } from "../../tipe";

export const mencatatPengeluaran: Panduan = {
  slug: "mencatat-pengeluaran",
  judul: "Mencatat pengeluaran",
  ringkasan: "Dari mengajukan, menyetujui, sampai menandai sudah dibayar.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["uang keluar", "belanja", "beban", "kas keluar", "ajukan", "setujui"],
  bagian: [
    {
      id: "tahap",
      judul: "Tiga tahap",
      poin: [
        "**Diajukan**: pengeluaran ditulis, uang belum keluar.",
        "**Disetujui**: boleh dibayar.",
        "**Sudah dibayar**: uang sudah keluar. Baru pada tahap ini pengeluaran masuk ke laporan.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Keuangan → Pengeluaran**, lalu klik **Catat Pengeluaran**.",
          gambar: { berkas: "1-catat-pengeluaran", alt: "Tombol Catat Pengeluaran" },
        },
        {
          judul: "Isi jumlah, penerima, dan keterangannya, lalu klik **Ajukan Pengeluaran**.",
          gambar: { berkas: "2-isi-form", alt: "Formulir pengeluaran yang sudah diisi" },
        },
        {
          judul: "Buka pengajuannya, lalu klik **Setujui**.",
          gambar: { berkas: "3-setujui", alt: "Tombol Setujui" },
        },
        {
          judul: "Setelah uangnya benar-benar dibayarkan, klik **Tandai Sudah Dibayar**.",
          gambar: { berkas: "4-tandai-dibayar", alt: "Tombol Tandai Sudah Dibayar" },
        },
        {
          judul: "Selesai. Jurnalnya dibuat otomatis.",
          gambar: { berkas: "5-hasil", alt: "Pengeluaran yang sudah dibayar beserta jurnalnya" },
        },
      ],
    },
    {
      id: "jenis",
      judul: "Memilih jenis pengeluaran",
      poin: [
        "**Beban Operasional**: belanja sehari-hari.",
        "**Penyaluran Donasi**: memberikan uang donasi ke penerimanya. Lihat [Menyalurkan donasi](menyalurkan-donasi).",
        "**Transfer Antar Rekening**: memindahkan uang sendiri, bukan pengeluaran.",
      ],
    },
  ],
};
