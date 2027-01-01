import type { Panduan } from "../../tipe";

export const mengaturWhatsapp: Panduan = {
  slug: "mengatur-whatsapp",
  judul: "Menghubungkan WhatsApp organisasi",
  ringkasan: "Supaya kode masuk, tagihan, dan pengingat terkirim lewat WhatsApp organisasi Anda.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["WA", "scan QR", "OTP", "notifikasi WhatsApp", "perangkat tertaut"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      poin: [
        "Siapkan nomor WhatsApp khusus organisasi, jangan nomor pribadi.",
        "HP dengan nomor itu harus ada di dekat Anda.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Notifikasi**, turun ke **WhatsApp Gateway**, lalu klik **Aktifkan**.",
          gambar: { berkas: "1-aktifkan", alt: "WhatsApp yang belum diaktifkan" },
        },
        {
          judul: "Klik **Scan QR**.",
          gambar: { berkas: "2-scan-qr", alt: "Tombol Scan QR" },
        },
        {
          judul: "Di HP, buka WhatsApp → **Perangkat Tertaut** → **Tautkan Perangkat**, lalu arahkan kamera ke kode di layar.",
          teks: ["Kodenya berganti setiap 30 detik. Kode pada gambar ini hanya contoh dan tidak bisa dipindai."],
          gambar: { berkas: "3-kode-qr", alt: "Kode yang dipindai dengan WhatsApp" },
        },
        {
          judul: "Tunggu sampai muncul tulisan **WhatsApp Terhubung**.",
          gambar: { berkas: "4-terhubung", alt: "WhatsApp yang sudah terhubung" },
        },
        {
          judul: "Nyalakan pesan yang ingin dikirim, lalu klik **Simpan**.",
          teks: ["Klik **Edit Teks** untuk mengubah kata-katanya. Biarkan kata di dalam kurung kurawal, karena itu diganti otomatis dengan nama atau nomor tagihan."],
          gambar: { berkas: "5-pilih-notifikasi", alt: "Saklar pesan WhatsApp dan tombol Edit Teks" },
        },
      ],
    },
    {
      id: "penting",
      judul: "Pesan yang sebaiknya dinyalakan",
      poin: [
        "**OTP Login via WA** supaya anggota bisa masuk tanpa kata sandi.",
        "**OTP Daftar Akun** dan **OTP Reset Password** untuk membuktikan nomor HP.",
        "**Keanggotaan aktif** supaya anggota tahu pendaftarannya disetujui.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Pesan tiba-tiba tidak terkirim", solusi: "Buka halaman ini lagi. Kalau statusnya belum tersambung, klik **Scan QR** dan tautkan ulang." },
        { masalah: "Takut nomor diblokir", solusi: "Jangan memakai nomor baru untuk mengirim ratusan pesan sekaligus. Jadikan email sebagai kanal utama di [pengaturan notifikasi](notifikasi-pelanggan)." },
      ],
    },
  ],
};
