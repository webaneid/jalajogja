import type { Panduan } from "../../tipe";

export const programSinergi: Panduan = {
  slug: "program-sinergi",
  judul: "Membuat program sinergi",
  ringkasan: "Membuat halaman khusus yang mempertemukan orang yang butuh sesuatu dengan usaha milik anggota.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang ingin mempromosikan usaha anggota.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin mengubah data Anggota.",
  kataKunci: ["sinergi", "usaha", "promosi", "jasa", "penawaran", "kebutuhan", "program"],
  bagian: [
    {
      id: "contoh",
      judul: "Contoh pemakaian",
      teks: ["Banyak sekolah mencari penjahit seragam dan jasa katering. Anda membuat satu halaman program, anggota yang punya usaha itu ikut serta, lalu halamannya dibagikan ke sekolah-sekolah."],
    },
    {
      id: "buat",
      judul: "Buat programnya",
      langkah: [
        {
          judul: "Buka **Anggota**, pilih **Sinergi**, klik tab **Program**, lalu **Program Baru**.",
          gambar: { berkas: "1-program-baru", alt: "Halaman Program Sinergi dengan tombol Program Baru ditandai" },
        },
        {
          judul: "Isi nama program dan ringkasannya.",
          teks: ["Alamat halaman terisi otomatis dari namanya. Deskripsi panjang dan gambar boleh ditambahkan nanti."],
          gambar: { berkas: "2-isi-program", alt: "Formulir Program Baru berisi nama program, alamat halaman, dan ringkasan" },
        },
        {
          judul: "Tulis jenis kebutuhannya di **Kategori kebutuhan**.",
          teks: ["Klik **Tambah kategori** untuk menambah baris. Contohnya Seragam dan Konsumsi."],
          gambar: { berkas: "3-kategori", alt: "Kategori kebutuhan Seragam dan Konsumsi dengan tombol Tambah kategori ditandai" },
        },
        {
          judul: "Ubah **Status** menjadi **Terbit**, lalu klik **Simpan**.",
          teks: ["Begitu terbit, anggota mendapat pemberitahuan di lonceng. Kalau belum siap, biarkan **Draft**."],
          gambar: { berkas: "4-terbitkan", alt: "Status program diubah menjadi Terbit dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "peserta",
      judul: "Ikutkan usaha anggota",
      teks: ["Anggota bisa ikut sendiri lewat halaman program. Anda juga bisa mengisikannya, asalkan data usahanya sudah lengkap."],
      langkah: [
        {
          judul: "Klik **Isikan keikutsertaan anggota**.",
          gambar: { berkas: "5-peserta", alt: "Halaman program dengan tombol Isikan keikutsertaan anggota ditandai" },
        },
        {
          judul: "Pilih anggota dan kategorinya, tulis penawaran singkat, lalu klik **Ikutkan**.",
          gambar: { berkas: "6-ikutkan", alt: "Formulir keikutsertaan Ahmad Zulkifli dengan usaha Konveksi Amanah dan tombol Ikutkan ditandai" },
        },
        {
          judul: "Periksa daftarnya.",
          teks: ["Di sini Anda bisa mengubah, menyembunyikan, atau mengeluarkan peserta. Kalau anggota mendaftar sendiri, klik **Setujui** supaya ia tampil."],
          gambar: { berkas: "7-peserta-tampil", alt: "Konveksi Amanah muncul di daftar peserta program" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Salin alamat di **Link untuk disebar**, lalu bagikan. Pengunjung yang tidak menemukan yang dicari bisa mengirim permintaan kepada pengurus. Permintaan itu masuk ke bagian **Permintaan pencarian** di halaman program."],
      gambar: { berkas: "8-halaman-program", alt: "Halaman program Belanja Seragam dan Konsumsi di website, menampilkan Konveksi Amanah" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Usahanya tidak bisa diikutkan", solusi: "Lengkapi dulu data usahanya: nama, bidang, deskripsi, logo atau foto, nomor WhatsApp, dan kabupaten." },
        { masalah: "Tombol WhatsApp peserta tidak muncul di halaman program", solusi: "Kalau keikutsertaannya diisikan pengurus, nomornya baru tampil setelah pemilik usaha mengizinkan dari akunnya sendiri." },
      ],
    },
  ],
};
