import type { Panduan } from "../../tipe";

export const tandaTanganPenerima: Panduan = {
  slug: "tanda-tangan-penerima",
  judul: "Meminta persetujuan penerima surat",
  ringkasan: "Untuk surat yang perlu dijawab penerimanya, misalnya pernyataan kesediaan menjadi panitia.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["kesediaan", "surat pernyataan", "bersedia", "ttd penerima"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Saat menulis surat, buka **Variabel penerima & tanda tangan**.",
          teks: ["Klik **Tempat tanda tangan penerima** untuk menyalinnya."],
          gambar: { berkas: "1-tanda-penerima", alt: "Daftar variabel penerima" },
        },
        {
          judul: "Tempel di bagian surat tempat penerima harus tanda tangan.",
          gambar: { berkas: "2-di-isi-surat", alt: "Tempat tanda tangan penerima di isi surat" },
        },
        {
          judul: "Simpan surat, minta [tanda tangan pengurus](meminta-tanda-tangan-surat), lalu klik **Tanda Tangan Penerima**.",
          gambar: { berkas: "3-tombol", alt: "Tombol Tanda Tangan Penerima" },
        },
        {
          judul: "Pastikan syaratnya sudah tercentang, lalu klik **Buat tautan**.",
          gambar: { berkas: "4-buat-tautan", alt: "Daftar syarat dan tombol Buat tautan" },
        },
        {
          judul: "Klik **Salin tautan** dan kirim ke penerimanya.",
          teks: ["Tombol **WA saya** membuka WhatsApp Anda sendiri. **WA organisasi** mengirim dari nomor organisasi, kalau [WhatsApp organisasi](mengatur-whatsapp) sudah tersambung."],
          gambar: { berkas: "5-bagikan", alt: "Tombol untuk membagikan tautan ke penerima" },
        },
      ],
    },
    {
      id: "penerima",
      judul: "Yang dilihat penerima",
      teks: [
        "Ia membaca suratnya, mengetik **6 angka terakhir nomor HP-nya**, lalu memilih bersedia atau tidak. Karena itu, pastikan nomor HP penerima sudah benar sebelum mengirim tautan.",
      ],
    },
  ],
};
