import type { Panduan } from "../../tipe";

export const mencatatSuratMasuk: Panduan = {
  slug: "mencatat-surat-masuk",
  judul: "Mencatat surat masuk",
  ringkasan: "Simpan surat yang diterima beserta berkasnya, lalu teruskan ke pengurus yang harus menindaklanjuti.",
  diperbarui: "2027-01-02",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["agenda", "disposisi", "arsip", "buku agenda", "scan"],
  bagian: [
    {
      id: "catat",
      judul: "Mencatat surat",
      langkah: [
        {
          judul: "Buka **Surat → Surat Masuk**, lalu klik **Catat Surat Masuk**.",
          gambar: { berkas: "1-catat-surat", alt: "Tombol Catat Surat Masuk" },
        },
        {
          judul: "Isi nomor, perihal, dan pengirimnya, lalu unggah hasil scan.",
          teks: ["Salin nomor persis seperti di suratnya. Nomor agenda boleh dikosongkan, akan diisi otomatis. Berkasnya PDF, JPG, atau PNG, paling besar 5 MB."],
          gambar: { berkas: "2-isi-form", alt: "Formulir surat masuk" },
        },
        {
          judul: "Surat tersimpan dan mendapat nomor agenda.",
          gambar: { berkas: "3-halaman-surat", alt: "Halaman surat masuk yang baru dicatat" },
        },
      ],
    },
    {
      id: "terima",
      judul: "Menerima surat dari organisasi lain",
      teks: [
        "Surat yang dikirim organisasi lain muncul di **Surat Masuk**, di lonceng, dan di **Perlu Tindakan** pada Dashboard.",
        "Buka suratnya, periksa berkasnya, lalu klik **Terima Surat**. Nomor agenda terisi otomatis dan pengirim melihat bahwa suratnya sudah diterima.",
      ],
    },
    {
      id: "bagikan",
      judul: "Membagikan surat lewat tautan",
      teks: [
        "Di surat masuk yang sudah diterima, klik **Buat tautan bagikan**, lalu **Bagikan** atau **Salin tautan**.",
        "**Siapa pun yang memegang tautan itu bisa membaca suratnya** tanpa login. Tautan berlaku 30 hari dan bisa dicabut kapan saja. Untuk surat yang sifatnya terbatas, pakai disposisi di bawah.",
      ],
    },
    {
      id: "disposisi",
      judul: "Meneruskan ke pengurus lain",
      teks: [
        "Meneruskan surat seperti ini biasa disebut **disposisi**.",
      ],
      langkah: [
        {
          judul: "Pilih penerimanya, tulis instruksi dan batas waktunya, lalu klik **Simpan**.",
          teks: ["Pilih **Tindak lanjut** kalau ada yang harus dikerjakan, atau **Pemberitahuan** kalau cukup dibaca."],
          gambar: { berkas: "4-disposisi", alt: "Mengisi penerima dan instruksi disposisi" },
        },
        {
          judul: "Setelah pekerjaannya beres, klik **Tandai selesai**.",
          gambar: { berkas: "5-tercatat", alt: "Disposisi yang sudah tersimpan" },
        },
      ],
    },
    {
      id: "agenda",
      judul: "Mencetak buku agenda",
      teks: [
        "Di halaman Surat Masuk, pilih rentang tanggal lalu klik **Ekspor Buku Agenda**.",
      ],
    },
  ],
};
