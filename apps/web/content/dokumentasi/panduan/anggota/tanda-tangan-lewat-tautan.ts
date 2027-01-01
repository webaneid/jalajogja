import type { Panduan } from "../../tipe";

export const tandaTanganLewatTautan: Panduan = {
  slug: "tanda-tangan-lewat-tautan",
  judul: "Menandatangani surat lewat tautan",
  ringkasan: "Membaca lalu menandatangani surat dari HP, tanpa mencetak.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang diminta menandatangani, dan penerima surat pernyataan.",
  akses: "Anda menerima tautannya dari pengurus.",
  kataKunci: ["ttd", "tanda tangan digital", "surat", "kesediaan", "pernyataan"],
  bagian: [
    {
      id: "pengurus",
      judul: "Kalau Anda pengurus",
      langkah: [
        {
          judul: "Buka tautannya, lalu masuk dengan akun Anda sendiri.",
          teks: ["Hanya orang yang ditunjuk yang bisa menandatangani."],
          gambar: { berkas: "1-masuk", alt: "Halaman masuk sebelum tanda tangan surat" },
        },
        {
          judul: "Baca isi suratnya.",
          gambar: { berkas: "2-baca-surat", alt: "Perihal, nomor, dan isi surat undangan" },
        },
        {
          judul: "Kalau sudah benar, klik **Tanda Tangan Sekarang**.",
          teks: ["Kalau ada yang salah, tutup saja halamannya dan beri tahu pembuat surat."],
          gambar: { berkas: "3-tanda-tangan", alt: "Tombol Tanda Tangan Sekarang ditandai" },
        },
      ],
    },
    {
      id: "selesai",
      judul: "Hasilnya",
      teks: [
        "Tanda tangan tersimpan dan surat mendapat alamat untuk [memeriksa keasliannya](memeriksa-keaslian).",
      ],
      gambar: { berkas: "4-tersimpan", alt: "Tanda tangan berhasil tersimpan" },
    },
    {
      id: "penerima",
      judul: "Kalau Anda diminta menyatakan kesediaan",
      teks: [
        "Tidak perlu akun. Anda hanya perlu nomor HP yang tercatat di pengurus.",
      ],
      langkah: [
        {
          judul: "Buka tautannya, masukkan 6 angka terakhir nomor HP Anda, lalu klik **Lanjut**.",
          teks: ["Kalau muncul jendela lain yang menutupi, keluar dulu dari akun Anda lalu buka lagi tautannya.", "Lima kali salah, tautannya terkunci. Mintalah tautan baru ke pengurus."],
          gambar: { berkas: "5-enam-angka", alt: "Kotak enam angka terakhir nomor HP dengan tombol Lanjut ditandai" },
        },
        {
          judul: "Baca isinya dan periksa data Anda.",
          gambar: { berkas: "6-baca-pernyataan", alt: "Isi pernyataan kesediaan" },
        },
        {
          judul: "Pilih **Bersedia** atau **Tidak bersedia**, goreskan tanda tangan dengan jari, lalu klik **Kirim jawaban**.",
          gambar: { berkas: "7-tanda-tangan-penerima", alt: "Kotak tanda tangan terisi dengan tombol Kirim jawaban ditandai" },
        },
      ],
    },
    {
      id: "terkirim",
      judul: "Setelah terkirim",
      teks: [
        "Jawaban tidak bisa diubah sendiri. Kalau salah pilih, hubungi pengurus.",
      ],
      gambar: { berkas: "8-terkirim", alt: "Ucapan terima kasih setelah menjawab" },
    },
    {
      id: "aman",
      judul: "Supaya aman",
      poin: [
        "Jangan meneruskan tautannya ke orang lain.",
        "Pastikan alamat websitenya milik organisasi Anda sebelum memasukkan password.",
        "Ragu? Telepon pengurusnya dulu.",
      ],
    },
  ],
};
