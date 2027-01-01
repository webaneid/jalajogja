import type { Panduan } from "../../tipe";

export const menandatanganiSyarat: Panduan = {
  slug: "menandatangani-syarat",
  judul: "Menandatangani syarat dan ketentuan",
  ringkasan: "Langkah pertama sebelum portal bisa dipakai. Cukup satu kali, kecuali syaratnya berubah.",
  diperbarui: "2027-01-01",
  untuk: "Produsen yang sudah disetujui pengurus.",
  akses: "Pemilik akun produsen.",
  kataKunci: ["tanda tangan", "kontrak", "perjanjian", "terkunci"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka portal produsen. Halaman syarat muncul otomatis. Baca sampai selesai.",
          gambar: { berkas: "1-baca-syarat", alt: "Halaman syarat dan ketentuan produsen" },
        },
        {
          judul: "Centang persetujuan, lalu klik **Tanda Tangan Sekarang**.",
          gambar: { berkas: "2-tanda-tangan", alt: "Tombol Tanda Tangan Sekarang" },
        },
        {
          judul: "Bukti tanda tangan muncul dan semua menu terbuka.",
          teks: ["Bukti ini bisa dilihat lagi kapan saja di menu **Syarat**."],
          gambar: { berkas: "3-bukti", alt: "Bukti tanda tangan digital" },
        },
      ],
    },
    {
      id: "berubah",
      judul: "Kalau syaratnya berubah",
      teks: [
        "Portal terkunci sampai Anda membaca dan menandatangani syarat yang baru. Pesanan yang sudah masuk tidak hilang.",
      ],
    },
  ],
};
