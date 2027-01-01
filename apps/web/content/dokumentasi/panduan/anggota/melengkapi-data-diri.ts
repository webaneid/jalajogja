import type { Panduan } from "../../tipe";

export const melengkapiDataDiri: Panduan = {
  slug: "melengkapi-data-diri",
  judul: "Melengkapi data diri",
  ringkasan: "Mengisi identitas, kontak, alamat, dan pendidikan supaya keanggotaan Anda tercatat benar.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang baru mendaftar, atau yang datanya berubah.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["edit profil", "ubah data", "alamat", "nomor hp", "foto profil", "lengkapi data"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mengisi",
      teks: [
        "Formulirnya tiga halaman. Kolom bertanda bintang merah wajib diisi.",
      ],
      langkah: [
        {
          judul: "Buka **Edit Profil**, lalu isi data identitas.",
          teks: ["Kalau tempat lahir Anda di Indonesia, ketik nama kabupatennya lalu **pilih dari daftar yang muncul**. Mengetik saja belum cukup."],
          gambar: { berkas: "1-data-identitas", alt: "Halaman pertama berisi nama, NIK, nomor induk, dan tanggal lahir" },
        },
        {
          judul: "Pilih profesi, status wali santri, dan cabang IKPM, lalu klik **Simpan & Lanjutkan**.",
          gambar: { berkas: "2-simpan-lanjutkan", alt: "Bagian bawah halaman pertama dengan tombol Simpan dan Lanjutkan ditandai" },
        },
        {
          judul: "Isi nomor HP, WhatsApp, dan email.",
          teks: ["Centang **Publik** hanya pada kontak yang boleh dilihat siapa saja di website."],
          gambar: { berkas: "3-kontak", alt: "Halaman kedua berisi nomor HP, WhatsApp, dan email dengan pilihan Publik" },
        },
        {
          judul: "Isi alamat rumah minimal sampai kecamatan, lalu klik **Simpan & Lanjutkan**.",
          teks: ["Media sosial boleh dikosongkan. Kalau diisi, semuanya tampil ke publik."],
          gambar: { berkas: "4-alamat", alt: "Kolom alamat domisili dengan keterangan mana yang tampil ke publik" },
        },
        {
          judul: "Tambahkan riwayat pendidikan kalau mau, lalu klik **Selesai**.",
          teks: ["Bagian ini boleh dilewati."],
          gambar: { berkas: "5-pendidikan", alt: "Halaman ketiga berisi riwayat pendidikan dengan tombol Selesai ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Anda kembali ke halaman akun. Di beberapa organisasi, Anda diminta mengisi satu data tambahan: [usaha](mengisi-data-usaha), [pesantren](mengisi-data-pesantren), atau [pekerjaan](mengisi-data-profesional). Pilih satu yang sesuai. Kalau belum siap, klik **Nanti saja**.",
        "Kalau Anda baru mendaftar di sebuah forum, judulnya **Pendaftaran Anda belum selesai** dan data itu wajib diisi dulu. Sesudah itu Anda bisa [bergabung ke forum](bergabung-ke-forum).",
      ],
      gambar: { berkas: "6-selesai", alt: "Jendela Isi Data dengan pilihan untuk mengisi data usaha, pesantren, atau profesional" },
    },
    {
      id: "privasi",
      judul: "Data apa yang dilihat orang lain?",
      tabel: {
        kepala: ["Data", "Tampil di website?"],
        baris: [
          ["NIK dan tanggal lahir", "Tidak pernah"],
          ["Alamat jalan, desa, dan kecamatan", "Tidak pernah"],
          ["Provinsi dan kabupaten", "Ya"],
          ["Nomor HP, WhatsApp, email", "Hanya kalau Anda mencentang Publik"],
          ["Media sosial", "Ya, kalau diisi"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol simpan menolak karena tempat lahir", solusi: "Pilih nama kabupatennya dari daftar yang muncul di bawah kolom, jangan hanya diketik." },
        { masalah: "Cabang IKPM saya tidak tahu", solusi: "Pilih cabang di kota tempat tinggal Anda sekarang. Bisa diubah kalau Anda pindah." },
      ],
    },
  ],
};
