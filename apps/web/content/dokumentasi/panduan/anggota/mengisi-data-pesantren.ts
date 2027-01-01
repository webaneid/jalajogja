import type { Panduan } from "../../tipe";

export const mengisiDataPesantren: Panduan = {
  slug: "mengisi-data-pesantren",
  judul: "Mengisi data pesantren",
  ringkasan: "Memasukkan pesantren atau lembaga pendidikan yang Anda kelola.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang memiliki, memimpin, atau mengelola pesantren.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["pondok", "lembaga pendidikan", "santri", "kiai", "direktori pesantren"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mengisi",
      langkah: [
        {
          judul: "Buka **Pesantren**, lalu klik **Tambah Pesantren**.",
          gambar: { berkas: "1-tambah", alt: "Halaman data pesantren yang masih kosong dengan tombol Tambah Pesantren ditandai" },
        },
        {
          judul: "Pasang foto, lalu isi nama, tahun berdiri, luas area, dan nama pimpinan.",
          teks: ["Nomor HP pimpinan boleh dikosongkan. Kalau diisi, nomor itu tidak ditampilkan ke publik."],
          gambar: { berkas: "2-identitas", alt: "Foto dan identitas pesantren sudah terisi" },
        },
        {
          judul: "Pilih kurikulum, jenis pondok, model pendidikan, dan kategori santri.",
          gambar: { berkas: "3-klasifikasi", alt: "Empat pilihan klasifikasi pesantren sudah terisi" },
        },
        {
          judul: "Tulis apa yang pesantren sediakan dan butuhkan.",
          teks: ["Ketik satu kata, lalu tekan **Enter**."],
          gambar: { berkas: "4-sinergi", alt: "Form Sinergi berisi Pelatihan guru dan Seragam" },
        },
        {
          judul: "Isi jumlah santri dan kontak pesantren.",
          teks: ["Centang **Publik** pada nomor yang boleh dihubungi siapa saja."],
          gambar: { berkas: "5-jumlah-kontak", alt: "Jumlah santri putra dan putri serta kontak pesantren" },
        },
        {
          judul: "Klik **Simpan**.",
          gambar: { berkas: "6-simpan", alt: "Bagian bawah formulir dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Pesantren Anda masuk ke daftar dan tampil di direktori pesantren.",
      ],
      gambar: { berkas: "7-tersimpan", alt: "Pesantren Contoh Hidayah tampil di daftar" },
    },
  ],
};
