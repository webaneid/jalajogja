import type { Panduan } from "../../tipe";

export const tandaTanganNotulen: Panduan = {
  slug: "tanda-tangan-notulen",
  judul: "Menandatangani dan membagikan notulen",
  ringkasan: "Pimpinan rapat dan notulis menandatangani dari perangkat masing-masing.",
  diperbarui: "2027-01-01",
  untuk: "Notulis rapat.",
  akses: "Ketua, Sekretaris, Bendahara, atau pengurus dengan akses ke Notulensi.",
  kataKunci: ["ttd notulen", "bagikan notulen", "kunci notulen"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka notulennya, turun ke **Tanda Tangan**, lalu klik **Salin tautan**.",
          teks: ["Setiap orang punya tautannya sendiri. Kirim ke orang yang tepat."],
          gambar: { berkas: "1-salin-tautan", alt: "Tombol Salin tautan untuk setiap penanda tangan" },
        },
        {
          judul: "Ia membuka tautan, masuk dengan akunnya, membaca isinya, lalu klik **Tanda Tangani Notulen**.",
          gambar: { berkas: "2-satu-sudah", alt: "Satu dari dua orang sudah menandatangani" },
        },
        {
          judul: "Setelah keduanya selesai, klik **Salin tautan bagikan**.",
          teks: ["Siapa pun yang memegang tautan ini bisa membaca dan mengunduh notulen tanpa masuk. Bagikan hanya ke orang yang berhak."],
          gambar: { berkas: "3-bagikan", alt: "Tombol untuk membagikan notulen" },
        },
      ],
    },
    {
      id: "ubah",
      judul: "Kalau isinya perlu diubah",
      teks: [
        "Notulen terkunci sejak tanda tangan pertama. Klik **Batalkan tanda tangan untuk mengubah**, perbaiki, lalu minta tanda tangan lagi. Tautan dan QR yang lama tidak berlaku lagi.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tertulis \"Belum punya akun yang aktif\"", solusi: "Orang itu belum bisa masuk. Bantu [mengaktifkan akunnya](kode-aktivasi-anggota) dulu, dan pastikan ia pengurus periode ini." },
        { masalah: "Muncul \"Tautan ini untuk orang lain\"", solusi: "Ia masuk memakai akun yang berbeda. Minta keluar, lalu masuk dengan akunnya sendiri." },
      ],
    },
  ],
};
