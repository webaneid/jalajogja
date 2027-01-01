import type { Panduan } from "../../tipe";

export const jenisDanTemplateSurat: Panduan = {
  slug: "jenis-dan-template-surat",
  judul: "Membuat jenis dan template surat",
  ringkasan: "Supaya surat yang sering dibuat tinggal dipilih, tidak perlu diketik ulang.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["kategori surat", "kode surat", "contoh surat", "undangan", "SK"],
  bagian: [
    {
      id: "beda",
      judul: "Apa bedanya?",
      poin: [
        "**Jenis surat** menentukan kode di nomor surat, misalnya UND untuk undangan dan SK untuk keputusan.",
        "**Template surat** berisi perihal dan isi yang sudah jadi.",
      ],
    },
    {
      id: "jenis",
      judul: "Menambah jenis surat",
      langkah: [
        {
          judul: "Buka **Surat → Template**, lalu klik **Tambah Jenis Surat**.",
          gambar: { berkas: "1-halaman", alt: "Halaman jenis surat dan template surat" },
        },
        {
          judul: "Isi nama dan kodenya, pilih susunan bagian atas surat, lalu klik **Simpan**.",
          teks: ["Layout 1 cocok untuk surat biasa. Layout 3 cocok untuk surat keputusan dan edaran."],
          gambar: { berkas: "2-isi-jenis", alt: "Formulir jenis surat baru" },
        },
      ],
    },
    {
      id: "template",
      judul: "Menambah template",
      langkah: [
        {
          judul: "Klik **Template Baru**, lalu isi nama dan perihalnya.",
          gambar: { berkas: "3-template-baru", alt: "Formulir template baru" },
        },
        {
          judul: "Tulis isi suratnya di lembar kertas.",
          teks: ["Tulis bagian yang selalu sama. Tanggal dan nama penerima bisa diubah nanti saat membuat surat."],
          gambar: { berkas: "4-isi-template", alt: "Menulis isi template" },
        },
        {
          judul: "Klik **Buat Template**.",
          gambar: { berkas: "5-simpan", alt: "Tombol Buat Template" },
        },
        {
          judul: "Template siap dipilih saat [membuat surat keluar](membuat-surat-keluar).",
          gambar: { berkas: "6-tersimpan", alt: "Jenis dan template yang sudah tersimpan" },
        },
      ],
    },
  ],
};
