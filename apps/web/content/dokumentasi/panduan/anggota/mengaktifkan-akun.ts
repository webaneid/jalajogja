import type { Panduan } from "../../tipe";

export const mengaktifkanAkun: Panduan = {
  slug: "mengaktifkan-akun",
  judul: "Mengaktifkan akun dengan kode dari pengurus",
  ringkasan: "Membuat password sendiri memakai kode aktivasi.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang datanya dimasukkan pengurus, atau yang tidak bisa memulihkan password sendiri.",
  akses: "Anda sudah menerima tautan dan kode aktivasi dari pengurus.",
  kataKunci: ["aktivasi", "kode", "akun baru", "password pertama"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mengaktifkan",
      langkah: [
        {
          judul: "Buka tautan dari pengurus, lalu isi kodenya dan password baru Anda.",
          teks: ["Isi kolom email hanya kalau email Anda belum pernah didaftarkan. Password minimal 8 karakter."],
          gambar: { berkas: "1-isi-kode", alt: "Halaman Aktivasi Akun dengan kode dan password terisi" },
        },
        {
          judul: "Klik **Simpan password**, lalu klik **Masuk**.",
          teks: ["Halaman ini juga menampilkan email yang Anda pakai untuk masuk. Catat kalau perlu."],
          gambar: { berkas: "2-berhasil", alt: "Pemberitahuan password sudah tersimpan dengan tombol Masuk ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Kode salah atau sudah tidak berlaku", solusi: "Kode hanya berlaku 24 jam dan hanya kode terakhir yang bisa dipakai. Minta kode baru ke pengurus." },
      ],
    },
  ],
};
