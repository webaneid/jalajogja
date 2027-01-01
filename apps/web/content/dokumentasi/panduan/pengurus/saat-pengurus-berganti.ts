import type { Panduan } from "../../tipe";

export const saatPengurusBerganti: Panduan = {
  slug: "saat-pengurus-berganti",
  judul: "Saat pengurus berganti",
  ringkasan: "Daftar serah terima supaya pengurus baru bisa langsung bekerja dan pengurus lama tidak lagi punya akses.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan sekretaris, lama maupun baru.",
  akses: "**Owner** atau **Ketua**. Sebagian langkah juga bisa dikerjakan **Sekretaris**.",
  kataKunci: ["serah terima", "ganti ketua", "kepengurusan baru", "pergantian", "musyawarah", "periode baru"],
  bagian: [
    {
      id: "urutan",
      judul: "Ingat urutannya",
      teks: [
        "Beri akses pengurus baru dulu, pastikan mereka sudah bisa masuk, baru cabut akses yang lama. Kalau dibalik, tidak ada yang bisa membuka dashboard.",
      ],
    },
    {
      id: "sebelum",
      judul: "Sebelum hari pergantian",
      langkah: [
        {
          judul: "Buat periode baru.",
          teks: ["Status periode berganti sendiri pada tanggal mulainya. Lihat [Membuat periode kepengurusan](membuat-periode-kepengurusan)."],
          gambar: { berkas: "1-periode", alt: "Daftar periode dengan tombol Periode Baru" },
        },
        {
          judul: "Atur divisi dan masukkan pengurus barunya.",
          teks: ["Lihat [Mengatur divisi](mengatur-divisi) dan [Menambah pengurus](menambah-pengurus)."],
        },
        {
          judul: "Selesaikan pekerjaan yang menggantung.",
          teks: ["Periksa pembayaran yang belum diverifikasi, pesanan yang belum dikirim, dan surat yang menunggu tanda tangan."],
        },
      ],
    },
    {
      id: "serah",
      judul: "Saat serah terima",
      langkah: [
        {
          judul: "Pastikan pengurus baru sudah bisa masuk ke dashboard.",
          teks: ["Undangan berlaku 7 hari. Lihat [Masuk ke dashboard untuk pertama kali](masuk-dashboard-pertama-kali)."],
        },
        {
          judul: "Ganti rekening dan QRIS kalau nama pemiliknya berubah.",
          teks: ["Periksa dua kali, karena pembeli dan donatur mentransfer ke sini. Lihat [Rekening dan QRIS](rekening-dan-qris)."],
        },
        {
          judul: "Serahkan HP dan nomor WhatsApp organisasi.",
          teks: ["Kalau nomornya ganti, hubungkan ulang. Lihat [Menghubungkan WhatsApp organisasi](mengatur-whatsapp)."],
        },
        {
          judul: "Serahkan email organisasi dan ganti kata sandinya.",
          teks: ["Kalau memakai Gmail, buat App Password baru. Lihat [Memakai email organisasi sendiri](email-organisasi)."],
        },
        {
          judul: "Ganti penanggung jawab harian.",
          teks: ["Kalau terlewat, bendahara lama tetap menerima ringkasan pembayaran. Lihat [Menunjuk penanggung jawab harian](penanggung-jawab)."],
        },
        {
          judul: "Serahkan akun di luar Jalakarta.",
          teks: ["Misalnya domain, Google Analytics, dan media sosial."],
        },
      ],
    },
    {
      id: "sesudah",
      judul: "Sesudah pengurus baru bekerja",
      langkah: [
        {
          judul: "Buka **Pengaturan → Pengguna**, lalu lihat siapa saja yang masih punya akses.",
          gambar: { berkas: "2-pengguna-aktif", alt: "Daftar pengguna yang punya akses dashboard beserta perannya" },
        },
        {
          judul: "Cabut akses yang sudah tidak bertugas.",
          teks: ["Namanya tetap ada di riwayat. Lihat [Mengakhiri akses pengurus](mengakhiri-akses-pengurus)."],
        },
        {
          judul: "Perbarui kontak dan profil organisasi kalau berubah.",
          teks: ["Lihat [Kontak organisasi](kontak-organisasi)."],
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Owner-nya ikut berganti", solusi: "Owner hanya satu dan tidak bisa dipindahkan dari dashboard. Hubungi pengelola Jalakarta." },
        { masalah: "Pengurus lama sudah tidak bisa dihubungi", solusi: "Owner, Ketua, atau Sekretaris tetap bisa mencabut aksesnya tanpa bantuannya." },
        { masalah: "Ada surat lama yang ditandatangani pengurus lama", solusi: "Biarkan. Surat itu tetap sah." },
      ],
    },
  ],
};
