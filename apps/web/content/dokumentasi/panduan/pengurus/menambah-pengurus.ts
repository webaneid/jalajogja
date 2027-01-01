import type { Panduan } from "../../tipe";

export const menambahPengurus: Panduan = {
  slug: "menambah-pengurus",
  judul: "Menambah pengurus",
  ringkasan: "Memasukkan anggota ke susunan pengurus, lalu memberinya akses ke dashboard.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan sekretaris yang menyusun kepengurusan.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**. Pengurus lain yang diberi izin mengubah data Pengurus bisa menambah nama, tetapi tidak bisa memberi akses dashboard.",
  kataKunci: ["tambah pengurus", "undang", "jabatan", "koordinator", "akses dashboard", "link undangan", "tanda tangan"],
  bagian: [
    {
      id: "siapkan",
      judul: "Yang perlu disiapkan",
      poin: [
        "Orangnya sudah terdaftar sebagai anggota dan punya nomor anggota. Kalau belum, lihat [Cara menambah anggota](cara-menambah-anggota).",
        "[Periode](membuat-periode-kepengurusan) dan [divisinya](mengatur-divisi) sudah dibuat.",
      ],
    },
    {
      id: "isi-data",
      judul: "Isi data jabatannya",
      langkah: [
        {
          judul: "Buka **Pengurus**, lalu klik **Tambah Pengurus**.",
          teks: ["Pastikan periode yang tampil di atas daftar sudah benar."],
          gambar: { berkas: "1-tambah-pengurus", alt: "Daftar Pengurus dengan tombol Tambah Pengurus ditandai" },
        },
        {
          judul: "Pilih anggotanya, tulis jabatannya, lalu pilih divisi.",
          teks: ["Ketua, sekretaris, dan bendahara umum biasanya dibiarkan **Tanpa divisi**."],
          gambar: { berkas: "2-isi-data", alt: "Formulir Tambah Pengurus berisi Maryam Salsabila sebagai Koordinator di Divisi Keanggotaan" },
        },
        {
          judul: "Atur urutan tampil dan hak tanda tangannya.",
          teks: [
            "Pilih **Koordinator** untuk pemimpin divisi supaya ia tampil paling depan di website. Yang lain pilih **Anggota**.",
            "Centang **Dapat Menandatangani Surat** kalau ia nanti menandatangani surat organisasi.",
          ],
          gambar: { berkas: "3-urutan-tanda-tangan", alt: "Pilihan Urutan Tampil dan kotak Dapat Menandatangani Surat" },
        },
      ],
    },
    {
      id: "beri-akses",
      judul: "Beri akses dashboard",
      teks: ["Bagian ini boleh dilewati. Tanpa akses pun, namanya tetap tampil di susunan pengurus."],
      langkah: [
        {
          judul: "Centang **Aktifkan Akses Dashboard**, pilih perannya, lalu klik **Tambah Pengurus & Beri Akses**.",
          teks: ["Untuk pengurus divisi, pilih **Ikut Divisi**. Bedanya dengan peran lain ada di [Hak akses pengurus](hak-akses-pengurus)."],
          gambar: { berkas: "4-beri-akses", alt: "Akses dashboard diaktifkan dengan peran Ikut Divisi dan tombol Tambah Pengurus & Beri Akses ditandai" },
        },
        {
          judul: "Kalau muncul tautan undangan, kirim kepada orangnya.",
          teks: [
            "Klik **Salin link** atau **Buka WhatsApp**. Kirim langsung ke orangnya, jangan di grup. Tautannya berlaku 7 hari.",
            "Yang harus ia lakukan ada di [Masuk ke dashboard untuk pertama kali](masuk-dashboard-pertama-kali).",
          ],
          gambar: { berkas: "5-undangan", alt: "Pesan pengurus tersimpan beserta tautan undangan yang disamarkan dan tombol Salin link ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Setelah klik **Selesai**, namanya muncul di divisinya. Susunan ini juga tampil di website organisasi."],
      gambar: { berkas: "6-hasil", alt: "Maryam Salsabila muncul di Divisi Keanggotaan pada Daftar Pengurus" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Orangnya tidak ada di pilihan", solusi: "Ia belum terdaftar sebagai anggota organisasi ini, atau belum punya nomor anggota. Lengkapi dulu datanya di menu Anggota." },
        { masalah: "Undangannya sudah kadaluarsa", solusi: "Buka data pengurusnya lewat ikon pensil, lalu simpan lagi perannya untuk membuat undangan baru." },
      ],
    },
  ],
};
