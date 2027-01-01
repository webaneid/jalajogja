import type { Panduan } from "../../tipe";

export const membuatNotulen: Panduan = {
  slug: "membuat-notulen",
  judul: "Membuat notulen rapat",
  ringkasan: "Catat hasil rapat satu kali. Notulennya bisa dicetak dan otomatis masuk Laporan Tahunan.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris atau siapa pun yang ditugasi mencatat rapat.",
  akses: "Ketua, Sekretaris, Bendahara, atau pengurus dengan akses ke Notulensi.",
  kataKunci: ["rapat", "notula", "daftar hadir", "hasil rapat", "keputusan"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Notulensi**, lalu klik **Buat Notulen**.",
          gambar: { berkas: "1-buat-notulen", alt: "Tombol Buat Notulen" },
        },
        {
          judul: "Isi judul, jenis, pimpinan, waktu, dan tempat rapat.",
          teks: ["Pimpinan rapat dipilih dari daftar pengurus, karena ia yang akan menandatangani."],
          gambar: { berkas: "2-data-rapat", alt: "Data rapat yang sudah terisi" },
        },
        {
          judul: "Masukkan yang hadir di **Tambah peserta**.",
          teks: ["Tamu yang belum terdaftar bisa diketik lewat **Tamu luar yang belum terdaftar**. Keterangan hadir bisa diganti di sebelah namanya."],
          gambar: { berkas: "3-daftar-hadir", alt: "Daftar hadir rapat" },
        },
        {
          judul: "Untuk setiap agenda, tulis pembahasan, keputusan, dan tugasnya.",
          teks: ["Tugas berisi apa yang dikerjakan, siapa yang mengerjakan, dan kapan harus selesai."],
          gambar: { berkas: "4-agenda", alt: "Pembahasan, keputusan, dan tugas dalam satu agenda" },
        },
        {
          judul: "Tambahkan foto bila ada, lalu klik **Simpan**.",
          gambar: { berkas: "5-simpan", alt: "Tombol Simpan di bawah formulir" },
        },
        {
          judul: "Klik **Pratinjau & PDF**.",
          gambar: { berkas: "6-tersimpan", alt: "Tombol Pratinjau dan PDF" },
        },
        {
          judul: "Periksa hasilnya, lalu klik **Buka PDF** untuk mencetak.",
          gambar: { berkas: "7-pratinjau", alt: "Notulen dalam bentuk siap cetak" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Setelah ini",
      teks: [
        "Kalau isinya sudah benar, [minta tanda tangan](tanda-tangan-notulen) pimpinan rapat dan notulis.",
      ],
    },
  ],
};
