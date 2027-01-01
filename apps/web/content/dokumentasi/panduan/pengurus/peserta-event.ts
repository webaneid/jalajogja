import type { Panduan } from "../../tipe";

export const pesertaEvent: Panduan = {
  slug: "peserta-event",
  judul: "Mengelola peserta acara",
  ringkasan: "Melihat pendaftar, memeriksa pembayaran, dan mengunduh daftarnya.",
  diperbarui: "2027-01-01",
  untuk: "Panitia acara.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Event.",
  kataKunci: ["pendaftar", "export", "excel", "konfirmasi", "bukti bayar", "panitia"],
  bagian: [
    {
      id: "lihat",
      judul: "Melihat pendaftar",
      langkah: [
        {
          judul: "Buka **Event → Acara**, lalu klik nama acaranya.",
          teks: ["Angka di atas menunjukkan jumlah pendaftar, yang sudah dikonfirmasi, dan yang hadir."],
          gambar: { berkas: "1-halaman-event", alt: "Halaman acara dengan ringkasan peserta" },
        },
        {
          judul: "Turun ke **Daftar Pendaftar**.",
          teks: ["Cari nama, atau klik nama tiket untuk menyaringnya."],
          gambar: { berkas: "2-daftar-pendaftar", alt: "Daftar pendaftar acara" },
        },
      ],
    },
    {
      id: "konfirmasi",
      judul: "Mengonfirmasi pembayaran",
      langkah: [
        {
          judul: "Klik **Lihat bukti**, lalu cocokkan dengan mutasi rekening.",
          gambar: { berkas: "3-bukti-bayar", alt: "Bukti bayar yang dibuka besar" },
        },
        {
          judul: "Klik **Konfirmasi** di baris peserta itu.",
          teks: ["Peserta langsung mendapat tiketnya. Tagihannya ikut lunas, jadi tidak perlu dikonfirmasi lagi di menu Keuangan."],
          gambar: { berkas: "4-terkonfirmasi", alt: "Peserta yang sudah dikonfirmasi" },
        },
      ],
    },
    {
      id: "lain",
      judul: "Yang juga bisa dikerjakan di sini",
      poin: [
        "**Export ke Excel**: hanya peserta yang sudah dikonfirmasi.",
        "**Export Semua Peserta**: termasuk yang belum bayar dan yang batal.",
        "**Tambah Peserta**: mendaftarkan orang yang datang langsung.",
        "Ikon pensil untuk memperbaiki data, dan ikon silang untuk membatalkan pendaftaran.",
      ],
    },
    {
      id: "hari-h",
      judul: "Hari acara",
      teks: [
        "Lihat [Check-in peserta](check-in-event).",
      ],
    },
  ],
};
