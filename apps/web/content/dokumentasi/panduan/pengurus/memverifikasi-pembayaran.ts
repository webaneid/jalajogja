import type { Panduan } from "../../tipe";

export const memverifikasiPembayaran: Panduan = {
  slug: "memverifikasi-pembayaran",
  judul: "Memverifikasi pembayaran",
  ringkasan: "Mencocokkan bukti transfer dengan uang yang benar-benar masuk, lalu menandainya lunas.",
  diperbarui: "2027-01-01",
  untuk: "Bendahara.",
  akses: "Ketua, Bendahara, atau pengurus dengan akses penuh ke Keuangan.",
  kataKunci: ["konfirmasi", "bukti transfer", "lunas", "tolak", "invoice", "tagihan", "validasi"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      poin: [
        "Siapkan mutasi rekening atau aplikasi bank Anda. Jalakarta **tidak** memeriksa rekening secara otomatis.",
        "Pastikan [akun keuangan sudah disiapkan](menyiapkan-akun-keuangan).",
      ],
    },
    {
      id: "verifikasi",
      judul: "Menerima pembayaran",
      langkah: [
        {
          judul: "Buka **Keuangan → Billing**, lalu klik tab **Verifikasi**.",
          gambar: { berkas: "1-tab-verifikasi", alt: "Tab Verifikasi di halaman invoice" },
        },
        {
          judul: "Buka tagihan yang ingin diperiksa.",
          teks: ["Semua tagihan di tab ini sudah dikirimi bukti oleh pembayarnya."],
          gambar: { berkas: "2-daftar-menunggu", alt: "Daftar tagihan yang menunggu verifikasi" },
        },
        {
          judul: "Turun ke **Riwayat Pembayaran** dan klik gambar buktinya.",
          gambar: { berkas: "3-riwayat-pembayaran", alt: "Bagian Riwayat Pembayaran dengan tombol Verifikasi dan Tolak" },
        },
        {
          judul: "Cocokkan bukti itu dengan mutasi rekening.",
          teks: ["Periksa nominal, tanggal, dan nama pengirim. Tiga angka terakhir nominal biasanya **kode unik**, gunanya membedakan transfer yang jumlahnya mirip."],
          gambar: { berkas: "4-bukti-transfer", alt: "Bukti transfer yang dibuka besar" },
        },
        {
          judul: "Klik **✓ Verifikasi**, periksa nominal yang diterima, lalu klik **Konfirmasi**.",
          gambar: { berkas: "5-nominal-diterima", alt: "Kolom nominal yang diterima sebelum dikonfirmasi" },
        },
        {
          judul: "Status berubah menjadi **Dikonfirmasi**.",
          teks: ["Jurnal dibuat otomatis, dan pesanan, donasi, atau tiketnya langsung ikut diperbarui."],
          gambar: { berkas: "6-lunas", alt: "Tagihan yang sudah lunas" },
        },
      ],
    },
    {
      id: "tolak",
      judul: "Menolak bukti yang tidak cocok",
      langkah: [
        {
          judul: "Klik **Tolak**, lalu tulis alasannya.",
          teks: ["Alasan ini dibaca oleh pembayar. Tulis apa yang harus ia lakukan."],
          gambar: { berkas: "7-tolak", alt: "Kolom alasan penolakan" },
        },
        {
          judul: "Klik **Tolak Bukti Ini**.",
          teks: ["Pembayar bisa mengirim bukti baru dari halaman tagihannya."],
          gambar: { berkas: "8-ditolak", alt: "Bukti yang sudah ditolak" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Uang yang masuk kurang dari tagihan", solusi: "Isi nominal sesuai uang yang benar-benar masuk. Tagihan menjadi terbayar sebagian dan sisanya masih bisa dibayar." },
        { masalah: "Muncul pesan \"Konfigurasi mapping akun belum lengkap\"", solusi: "Selesaikan dulu [Menyiapkan akun keuangan](menyiapkan-akun-keuangan)." },
      ],
    },
  ],
};
