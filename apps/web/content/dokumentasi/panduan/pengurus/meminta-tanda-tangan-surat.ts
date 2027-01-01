import type { Panduan } from "../../tipe";

export const memintaTandaTanganSurat: Panduan = {
  slug: "meminta-tanda-tangan-surat",
  judul: "Meminta tanda tangan surat",
  ringkasan: "Penanda tangan cukup membuka tautan dari HP. Tidak perlu mencetak atau memindai.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["ttd", "tanda tangan digital", "QR", "tautan", "link"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka suratnya, turun ke **Status Penandatangan**, lalu klik **Salin**.",
          teks: ["Kirim tautan itu langsung ke orangnya, misalnya lewat WhatsApp. Tautan berlaku 30 hari."],
          gambar: { berkas: "1-salin-tautan", alt: "Tombol untuk menyalin tautan tanda tangan" },
        },
        {
          judul: "Tunggu sampai ia menandatangani.",
          teks: ["Cara dari sisi penanda tangan ada di [Tanda tangan lewat tautan](tanda-tangan-lewat-tautan). Setelah selesai, kode QR muncul di surat. QR pada gambar ini sengaja dikaburkan."],
          gambar: { berkas: "2-sudah-ditandatangani", alt: "Surat yang sudah ditandatangani" },
        },
        {
          judul: "Setelah surat disampaikan, buka **Edit** lalu klik **Kirim Surat**.",
          gambar: { berkas: "3-tandai-terkirim", alt: "Tombol Kirim Surat" },
        },
        {
          judul: "Status berubah menjadi **Terkirim**.",
          gambar: { berkas: "4-terkirim", alt: "Surat berstatus Terkirim" },
        },
      ],
    },
    {
      id: "penting",
      judul: "Yang perlu diketahui",
      poin: [
        "Jangan membagikan tautan tanda tangan di grup. Kirim hanya ke orang yang ditunjuk.",
        "Setelah ada tanda tangan, **isi surat terkunci**. Kalau ada yang salah, batalkan tanda tangannya atau buat surat baru.",
        "Penerima bisa memindai QR untuk [memeriksa keaslian](memeriksa-keaslian) surat.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tidak ada tautan untuk disalin", solusi: "Penanda tangannya belum dipilih. Klik **Edit**, pilih pengurus di bagian **Tanda Tangan**, lalu simpan." },
        { masalah: "Tautannya sudah kedaluwarsa", solusi: "Buka halaman surat lagi dan salin tautan yang baru." },
      ],
    },
  ],
};
