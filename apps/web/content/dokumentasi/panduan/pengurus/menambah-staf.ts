import type { Panduan } from "../../tipe";

export const menambahStaf: Panduan = {
  slug: "menambah-staf",
  judul: "Menambah staf",
  ringkasan: "Memberi akses kepada admin atau pegawai yang tidak masuk susunan pengurus, dengan izin yang Anda tentukan sendiri.",
  diperbarui: "2027-01-01",
  untuk: "Organisasi yang dibantu admin website, pegawai, atau relawan.",
  akses: "**Owner** atau **Ketua** untuk membuat role kustom. Menambah staf bisa dilakukan **Owner**, **Ketua**, atau **Sekretaris**.",
  kataKunci: ["admin", "pegawai", "karyawan", "relawan", "role kustom", "orang luar", "izin khusus"],
  bagian: [
    {
      id: "buat-role",
      judul: "Buat role kustom",
      teks: ["Lewati bagian ini kalau stafnya cukup memakai peran yang sudah ada, misalnya Bendahara."],
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Pengaturan**, klik tab **Role Kustom**, lalu **Buat Role**.",
          gambar: { berkas: "1-buat-role", alt: "Halaman Role Kustom dengan tombol Buat Role ditandai" },
        },
        {
          judul: "Beri nama, pilih tingkat izin tiap menu, lalu klik **Buat Role**.",
          teks: ["Contoh: untuk admin website, pilih **Full** di **Website** dan **Media**, sisanya **Tidak**. Pilihan **Tidak** terletak di bawah nama menunya."],
          gambar: { berkas: "2-isi-role", alt: "Jendela Buat Role Kustom berisi nama Admin Website dan pilihan hak akses per modul" },
        },
        {
          judul: "Role siap dipakai.",
          gambar: { berkas: "3-role-jadi", alt: "Role Admin Website muncul di daftar role kustom" },
        },
      ],
    },
    {
      id: "tambah",
      judul: "Tambahkan orangnya",
      langkah: [
        {
          judul: "Pilih **Staf**, isi datanya, lalu klik **Tambah**.",
          teks: [
            "Kalau ia anggota, pilih **Dari anggota** supaya akunnya tetap satu. Kalau bukan, pilih **Orang luar** lalu isi nama dan emailnya.",
            "Pastikan emailnya benar, karena undangan dikirim ke sana.",
          ],
          gambar: { berkas: "4-isi-staf", alt: "Formulir Tambah Staf untuk Rahmat Kurniawan dengan role Admin Website dan tombol Tambah ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Stafnya muncul di daftar dengan status **Belum menerima undangan**. Setelah membuka email dan menerima undangan, ia bisa masuk ke dashboard."],
      gambar: { berkas: "5-hasil", alt: "Rahmat Kurniawan muncul di daftar staf dengan status Belum menerima undangan" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Email undangannya tidak sampai", solusi: "Minta ia memeriksa folder spam. Kalau tetap tidak ada, klik **Kirim ulang** di barisnya." },
        { masalah: "Muncul pesan email ini milik anggota", solusi: "Orangnya sudah terdaftar sebagai anggota. Tambahkan lewat pilihan **Dari anggota**." },
        { masalah: "Stafnya sudah berhenti", solusi: "Klik **Nonaktifkan** di barisnya. Kalau ia belum pernah menerima undangan, boleh langsung **Hapus**." },
      ],
    },
  ],
};
