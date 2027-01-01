import type { Panduan } from "../../tipe";

export const konfirmasiPembayaran: Panduan = {
  slug: "konfirmasi-pembayaran",
  judul: "Membayar dan mengirim bukti",
  ringkasan: "Transfer sesuai tagihan, lalu unggah buktinya supaya diperiksa pengurus.",
  diperbarui: "2027-01-01",
  untuk: "Semua yang punya tagihan: belanja, donasi, qurban, atau event.",
  akses: "Halaman tagihan terbuka. Alamatnya ada di pesan yang Anda terima, atau buka dari [riwayat transaksi](riwayat-transaksi).",
  kataKunci: ["transfer", "bukti bayar", "invoice", "kode unik", "qris", "verifikasi"],
  bagian: [
    {
      id: "bayar",
      judul: "Membayar",
      langkah: [
        {
          judul: "Buka tagihan dan periksa isinya.",
          gambar: { berkas: "1-tagihan", alt: "Tagihan berisi data pemesan dan barang" },
        },
        {
          judul: "Transfer **persis** sebesar **Total yang Harus Dibayar**, sampai angka terakhir.",
          teks: ["Di dalamnya ada **Kode Unik**, tambahan kecil di bawah seribu rupiah. Dengan angka itu pengurus tahu uangnya dari Anda."],
          gambar: { berkas: "2-rekening", alt: "Total yang harus dibayar, kode unik, dan rekening tujuan" },
        },
      ],
    },
    {
      id: "bukti",
      judul: "Mengirim bukti",
      langkah: [
        {
          judul: "Klik **Konfirmasi Pembayaran**, lalu isi bank pengirim dan tanggal transfer.",
          teks: ["Di HP, **Konfirmasi Pembayaran** ada di bawah layar.", "Nominal dan nama sudah terisi. Ubah kalau yang Anda transfer berbeda."],
          gambar: { berkas: "3-isi-konfirmasi", alt: "Formulir konfirmasi pembayaran terisi" },
        },
        {
          judul: "Unggah foto atau tangkapan layar bukti transfer, lalu klik **Kirim Konfirmasi**.",
          gambar: { berkas: "4-kirim", alt: "Bukti transfer terunggah dengan tombol Kirim Konfirmasi ditandai" },
        },
        {
          judul: "Cocokkan nominalnya sekali lagi, lalu klik **Ya, Kirim Konfirmasi**.",
          gambar: { berkas: "5-periksa-lagi", alt: "Pertanyaan terakhir sebelum konfirmasi dikirim" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Muncul tulisan **Pembayaran Anda Sedang Diverifikasi**. Tunggu pengurus memeriksa, biasanya paling lama satu hari. Jangan mengirim dua kali.",
      ],
      gambar: { berkas: "6-diverifikasi", alt: "Tanda bahwa pembayaran sedang diverifikasi" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Saya transfer tanpa kode unik", solusi: "Tetap kirim buktinya dengan nominal yang sebenarnya. Kekurangannya akan tertulis sebagai sisa tagihan." },
        { masalah: "Ingin membayar bertahap", solusi: "Sebagian tiket acara boleh dicicil. Lihat [Membayar dengan cicilan](membayar-cicilan)." },
        { masalah: "Sudah lewat jatuh tempo", solusi: "Hubungi penjual atau pengurus dulu sebelum transfer." },
        { masalah: "Lebih dari sehari belum dikonfirmasi", solusi: "Hubungi pengurus dan sebutkan nomor tagihannya." },
      ],
    },
  ],
};
