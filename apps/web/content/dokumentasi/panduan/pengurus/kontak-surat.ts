import type { Panduan } from "../../tipe";

export const kontakSurat: Panduan = {
  slug: "kontak-surat",
  judul: "Menyimpan kontak surat",
  ringkasan: "Daftar alamat untuk instansi dan orang luar yang sering dikirimi surat.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["alamat", "penerima", "instansi", "buku alamat"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Surat → Kontak**, lalu klik **Tambah Kontak**.",
          gambar: { berkas: "1-daftar-kontak", alt: "Halaman Kontak Surat" },
        },
        {
          judul: "Isi datanya, lalu klik **Tambah Kontak** di bawah formulir.",
          teks: ["Hanya nama yang wajib. Isi email kalau surat akan dikirim lewat email."],
          gambar: { berkas: "2-isi-kontak", alt: "Formulir kontak baru" },
        },
        {
          judul: "Kontak siap dipilih sebagai penerima atau pengirim surat.",
          gambar: { berkas: "3-tersimpan", alt: "Kontak baru di dalam daftar" },
        },
      ],
    },
    {
      id: "anggota",
      judul: "Apakah anggota perlu dimasukkan?",
      teks: [
        "Tidak. Anggota sudah muncul sendiri saat Anda mengetik namanya di kolom penerima.",
      ],
    },
  ],
};
