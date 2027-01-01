import type { Panduan } from "../../tipe";

export const warnaDanFont: Panduan = {
  slug: "warna-dan-font",
  judul: "Mengganti warna dan font",
  ringkasan: "Sekali diatur, berlaku untuk website dan semua dokumen organisasi.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["tampilan", "tema", "huruf", "font surat", "warna website"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Tampilan**, lalu pilih warna utamanya.",
          teks: ["Klik kotak warnanya, atau tempel kode warna dari desainer Anda."],
          gambar: { berkas: "1-warna", alt: "Pilihan warna utama dan sekunder" },
        },
        {
          judul: "Pilih font untuk teks dan judul.",
          teks: ["Font ini juga dipakai di surat, laporan, notulen, program kerja, dan sertifikat."],
          gambar: { berkas: "2-pilihan-font", alt: "Daftar pilihan font" },
        },
        {
          judul: "Isi **Teks Footer** kalau perlu, lalu klik **Simpan**.",
          gambar: { berkas: "3-teks-bawah", alt: "Teks footer dan tombol Simpan" },
        },
        {
          judul: "Tombol dan tautan di website ikut berubah.",
          gambar: { berkas: "4-hasilnya", alt: "Website dengan warna baru" },
        },
      ],
    },
    {
      id: "tips",
      judul: "Memilih warna",
      teks: [
        "Pilih warna utama yang cukup gelap. Tulisan di atas tombol berwarna putih, jadi warna terlalu muda akan sulit dibaca.",
      ],
    },
  ],
};
