import type { Panduan } from "../../tipe";

export const ikutProgramSinergi: Panduan = {
  slug: "ikut-program-sinergi",
  judul: "Ikut Program Sinergi",
  ringkasan: "Menawarkan bantuan atau produk Anda ke program yang dibuka pengurus.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang punya usaha, pekerjaan, atau pesantren.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["program", "tawaran", "kerja sama", "penawaran"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara ikut",
      langkah: [
        {
          judul: "Buka **Sinergi**, pilih programnya, lalu klik **Ikut program ini**.",
          gambar: { berkas: "1-ikut", alt: "Program Belanja Seragam dan Konsumsi dengan tombol Ikut program ini ditandai" },
        },
        {
          judul: "Pilih kategori, tulis apa yang bisa Anda bantu, centang persetujuan, lalu klik **Kirim**.",
          teks: ["Tulis yang jelas: barangnya apa, jumlah paling sedikit, dan berapa lama."],
          gambar: { berkas: "2-form", alt: "Formulir ikut program dengan tombol Kirim ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Tawaran Anda menunggu persetujuan pengurus. Setelah disetujui, usaha Anda tampil di halaman program dan pengunjung bisa menghubungi WhatsApp usaha Anda. Klik **Ubah** untuk memperbaiki, atau **Berhenti ikut** untuk menariknya.",
      ],
      gambar: { berkas: "3-terkirim", alt: "Tawaran bertanda Menunggu persetujuan pengurus" },
    },
  ],
};
