import type { Panduan } from "../../tipe";

export const checkInEvent: Panduan = {
  slug: "check-in-event",
  judul: "Check-in peserta",
  ringkasan: "Menandai peserta yang hadir, dengan mencari nama atau memindai kode QR di tiketnya.",
  diperbarui: "2027-01-01",
  untuk: "Panitia di meja pendaftaran.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Event.",
  kataKunci: ["scan", "qr", "kamera", "hadir", "absen", "presensi", "daftar ulang"],
  bagian: [
    {
      id: "nama",
      judul: "Dengan mencari nama",
      langkah: [
        {
          judul: "Buka acaranya, lalu klik **Check-in**.",
          gambar: { berkas: "1-tombol-check-in", alt: "Tombol Check-in di halaman acara" },
        },
        {
          judul: "Ketik nama peserta, lalu klik **Check-in** di sebelah namanya.",
          gambar: { berkas: "2-cari-manual", alt: "Mencari nama peserta" },
        },
        {
          judul: "Peserta ditandai **Hadir** beserta jamnya.",
          gambar: { berkas: "3-hadir", alt: "Peserta yang sudah hadir" },
        },
      ],
    },
    {
      id: "qr",
      judul: "Dengan kamera",
      langkah: [
        {
          judul: "Klik **Scan QR**, lalu **Aktifkan Kamera**.",
          teks: ["Browser akan meminta izin memakai kamera. Pilih **Izinkan**."],
          gambar: { berkas: "4-scan-qr", alt: "Tombol Aktifkan Kamera" },
        },
        {
          judul: "Arahkan kamera ke kode QR di tiket peserta.",
          teks: ["Begitu terbaca, muncul ucapan selamat datang dengan nama peserta. Kamera tetap menyala untuk peserta berikutnya."],
          gambar: { berkas: "5-hasil-scan", alt: "Kamera membaca kode QR dan menampilkan nama peserta" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Kamera tidak menyala", solusi: "Izin kamera mungkin pernah ditolak. Buka pengaturan situs di browser, izinkan kamera, lalu muat ulang halaman. Sementara itu, pakai pencarian nama." },
        { masalah: "Nama peserta tidak bisa di-check-in", solusi: "Pendaftarannya belum dikonfirmasi. Konfirmasi dulu pembayarannya di [Mengelola peserta acara](peserta-event)." },
        { masalah: "Kode QR tidak terbaca", solusi: "Minta peserta menaikkan kecerahan layar HP, lalu jauhkan sedikit sampai seluruh kode masuk ke kotak." },
      ],
    },
  ],
};
