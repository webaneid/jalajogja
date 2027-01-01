import type { Panduan } from "../../tipe";

export const kontakOrganisasi: Panduan = {
  slug: "kontak-organisasi",
  judul: "Mengisi kontak dan media sosial",
  ringkasan: "Supaya orang tahu cara menghubungi organisasi Anda.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["alamat", "telepon", "WhatsApp", "Instagram", "sosmed"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Kontak & Sosmed**, lalu isi email dan telepon.",
          teks: ["Pakai email dan nomor organisasi, karena akan dilihat semua orang."],
          gambar: { berkas: "1-email-dan-telepon", alt: "Kolom email dan telepon organisasi" },
        },
        {
          judul: "Isi alamat sekretariat.",
          gambar: { berkas: "2-alamat", alt: "Kolom alamat organisasi" },
        },
        {
          judul: "Isi akun media sosial, lalu klik **Simpan**.",
          teks: ["Untuk Instagram, X, dan TikTok, tulis nama akunnya saja tanpa tanda @."],
          gambar: { berkas: "3-sosial-media", alt: "Kolom media sosial dan tombol Simpan" },
        },
        {
          judul: "Semuanya tampil di bagian bawah website.",
          gambar: { berkas: "4-di-bawah-website", alt: "Kontak di bagian bawah website" },
        },
      ],
    },
    {
      id: "catatan",
      judul: "Dipakai di mana lagi?",
      teks: [
        "Email dan telepon ini juga muncul di kop surat kalau Anda belum memasang gambar kop.",
      ],
    },
  ],
};
