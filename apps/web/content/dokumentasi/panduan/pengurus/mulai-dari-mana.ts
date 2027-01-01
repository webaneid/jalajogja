import type { Panduan } from "../../tipe";

export const mulaiDariMana: Panduan = {
  slug: "mulai-dari-mana",
  judul: "Saya harus mulai dari mana?",
  ringkasan: "Urutan yang disarankan, supaya Anda tidak bingung membuka menu yang mana dulu.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus baru dan organisasi yang baru mulai memakai Jalakarta.",
  akses: "Tergantung langkahnya. Hak akses ditulis di bagian atas setiap panduan.",
  kataKunci: ["mulai", "awal", "pertama", "persiapan", "urutan", "bingung"],
  bagian: [
    {
      id: "pengurus-baru",
      judul: "Kalau Anda baru jadi pengurus",
      langkah: [
        { judul: "Terima undangan, lalu masuk ke dashboard.", teks: ["Caranya ada di [Masuk ke dashboard untuk pertama kali](masuk-dashboard-pertama-kali)."] },
        { judul: "Kenali isi dashboard.", teks: ["Baca [Mengenal dashboard](mengenal-dashboard). Cukup beberapa menit."] },
        { judul: "Cek apa saja yang boleh Anda kerjakan.", teks: ["Kalau ada menu yang tidak terlihat, biasanya itu soal hak akses. Lihat [Hak akses pengurus](hak-akses-pengurus)."] },
      ],
    },
    {
      id: "organisasi-baru",
      judul: "Kalau organisasinya baru mulai",
      teks: ["Kerjakan berurutan. Susunan pengurus didahulukan supaya pekerjaannya bisa dibagi."],
      langkah: [
        { judul: "Buat periode kepengurusan.", teks: ["Semua pengurus dan divisi menempel pada periode. Lihat [Membuat periode kepengurusan](membuat-periode-kepengurusan)."] },
        { judul: "Atur divisi.", teks: ["Hak akses bisa diberikan sekaligus untuk satu divisi. Lihat [Mengatur divisi dan hak aksesnya](mengatur-divisi)."] },
        {
          judul: "Masukkan data anggota.",
          teks: [
            "Punya daftar di Excel? Pakai [Memasukkan banyak anggota dari Excel](impor-anggota-excel). Kalau hanya beberapa orang, pakai [Cara menambah anggota](cara-menambah-anggota).",
            "Pengurus dipilih dari data anggota, jadi orangnya harus terdaftar dulu.",
          ],
        },
        { judul: "Tambahkan pengurus dan kirim undangannya.", teks: ["Lihat [Menambah pengurus](menambah-pengurus)."] },
        { judul: "Atur cara orang mendaftar.", teks: ["Tentukan apakah pendaftar harus disetujui dulu. Lihat [Pengaturan keanggotaan](pengaturan-keanggotaan)."] },
      ],
    },
  ],
};
