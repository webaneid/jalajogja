import type { Panduan } from "../../tipe";

export const mengisiDataUsaha: Panduan = {
  slug: "mengisi-data-usaha",
  judul: "Mengisi data usaha",
  ringkasan: "Memasukkan usaha Anda supaya tampil di direktori dan ditemukan anggota lain.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang punya atau mengelola usaha.",
  akses: "Anda sudah masuk ke akun anggota. Siapkan logo dan satu foto usaha.",
  kataKunci: ["bisnis", "toko", "umkm", "direktori usaha", "logo", "sinergi"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mengisi",
      langkah: [
        {
          judul: "Buka **Usaha**, lalu klik **Tambah Usaha**.",
          gambar: { berkas: "1-tambah", alt: "Halaman data usaha yang masih kosong dengan tombol Tambah Usaha ditandai" },
        },
        {
          judul: "Klik **Pilih Foto** untuk memasang logo dan foto sampul.",
          teks: ["Pilih tab **Upload Baru** untuk mengambil foto dari HP atau komputer. Ukuran paling besar 10 MB."],
          gambar: { berkas: "2-foto", alt: "Logo dan foto sampul usaha sudah terpasang" },
        },
        {
          judul: "Isi nama, deskripsi, kategori, sektor, dan bidang usaha.",
          gambar: { berkas: "3-identitas", alt: "Kolom nama usaha dan deskripsi terisi" },
        },
        {
          judul: "Tulis apa yang Anda sediakan dan apa yang Anda cari.",
          teks: ["Ketik satu kata, lalu tekan **Enter**. Ulangi untuk yang berikutnya. Inilah yang dipakai untuk [mempertemukan Anda dengan anggota lain](sinergi-anggota), jadi pakai kata yang umum, misalnya \"katering\"."],
          gambar: { berkas: "4-sinergi", alt: "Kotak Form Sinergi berisi Cetak undangan dan Kertas" },
        },
        {
          judul: "Isi legalitas, jabatan, dan skala usaha.",
          teks: ["Omzet tidak pernah ditampilkan ke publik."],
          gambar: { berkas: "5-skala", alt: "Pilihan legalitas, jabatan, jumlah karyawan, cabang, dan omzet" },
        },
        {
          judul: "Isi alamat minimal sampai kecamatan, dan nomor WhatsApp usaha.",
          gambar: { berkas: "6-alamat-kontak", alt: "Alamat usaha terisi sampai kecamatan" },
        },
        {
          judul: "Klik **Simpan**.",
          gambar: { berkas: "7-simpan", alt: "Bagian bawah formulir dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Usaha Anda masuk ke daftar. Klik gambar pensil untuk mengubah, atau gambar tempat sampah untuk menghapus. Anda boleh menambahkan lebih dari satu usaha.",
      ],
      gambar: { berkas: "8-tersimpan", alt: "Percetakan Nusantara tampil di daftar usaha" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Muncul pesan merah setelah klik Simpan", solusi: "Baca pesannya. Biasanya masih ada kolom wajib yang kosong, paling sering foto sampul atau yang Anda sediakan." },
        { masalah: "Menu Usaha tidak ada", solusi: "Organisasi Anda tidak menyalakan bagian ini, atau namanya diganti." },
      ],
    },
  ],
};
