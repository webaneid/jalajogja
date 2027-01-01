import type { Panduan } from "../../tipe";

export const membuatSuratKeluar: Panduan = {
  slug: "membuat-surat-keluar",
  judul: "Membuat surat keluar",
  ringkasan: "Dari memilih template sampai surat siap diunduh sebagai PDF.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["tulis surat", "nomor surat", "undangan", "PDF", "cetak surat"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      poin: [
        "Pastikan [kop dan nomor surat](pengaturan-surat) sudah disiapkan.",
        "Siapkan [jenis surat](jenis-dan-template-surat), karena nomor surat dibuat dari kodenya.",
      ],
    },
    {
      id: "tulis",
      judul: "Menulis surat",
      langkah: [
        {
          judul: "Buka **Surat → Surat Keluar**, lalu klik **Surat Baru**.",
          gambar: { berkas: "1-surat-baru", alt: "Tombol Surat Baru" },
        },
        {
          judul: "Pilih jenis surat, pengurus yang mengeluarkan, dan templatenya.",
          gambar: { berkas: "2-jenis-dan-template", alt: "Pilihan jenis surat, pengurus, dan template" },
        },
        {
          judul: "Klik **Generate** untuk mengambil nomor, lalu ketik nama penerima.",
          teks: ["Pilih nama dari daftar yang muncul. Penerima bisa anggota atau [kontak surat](kontak-surat)."],
          gambar: { berkas: "3-nomor-dan-penerima", alt: "Tombol Generate dan pencarian penerima" },
        },
        {
          judul: "Periksa dan ubah isinya langsung di lembar kertas.",
          gambar: { berkas: "4-isi-surat", alt: "Isi surat di lembar kertas" },
        },
        {
          judul: "Isi jumlah **Lampiran**, kalau ada.",
          gambar: { berkas: "6-lampiran", alt: "Kolom lampiran sudah terisi" },
        },
        {
          judul: "Di bagian **Tanda Tangan**, pilih layout lalu pilih pengurusnya.",
          teks: ["Layout menentukan berapa orang yang menandatangani dan letaknya."],
          gambar: { berkas: "7-penandatangan", alt: "Layout dan penanda tangan surat" },
        },
        {
          judul: "Klik **Simpan Draft** kalau surat masih menunggu tanda tangan, atau **Kirim Surat** kalau sudah disampaikan.",
          teks: ["Surat lama yang hanya perlu disimpan? Klik **Arsipkan**."],
          gambar: { berkas: "5-simpan-draft", alt: "Tombol Simpan Draft dan Kirim Surat" },
        },
        {
          judul: "Klik **Detail Surat** di bagian atas.",
          teks: ["Dari halaman ini Anda bisa mengunduh PDF dan [meminta tanda tangan](meminta-tanda-tangan-surat)."],
          gambar: { berkas: "8-halaman-surat", alt: "Halaman surat dengan tombol Unduh PDF" },
        },
      ],
    },
    {
      id: "status",
      judul: "Arti status surat",
      tabel: {
        kepala: ["Status", "Artinya"],
        baris: [
          ["Draft", "Masih bisa diubah"],
          ["Terkirim", "Surat sudah disampaikan ke penerima"],
          ["Diarsipkan", "Disimpan sebagai arsip"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol Generate tidak bisa diklik", solusi: "Pilih **Jenis Surat** dulu." },
        { masalah: "Salah klik Kirim Surat", solusi: "Klik **Jadikan Draft**. Tombol ini hilang kalau surat sudah ditandatangani." },
        { masalah: "Apakah Kirim Surat mengirim email ke penerima?", solusi: "Tidak. Tombol itu hanya menandai bahwa surat sudah dikirim. Kirim PDF-nya sendiri, atau pakai [surat massal](surat-massal) untuk mengirim email." },
      ],
    },
  ],
};
