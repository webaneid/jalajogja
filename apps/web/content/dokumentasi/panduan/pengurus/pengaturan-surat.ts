import type { Panduan } from "../../tipe";

export const pengaturanSurat: Panduan = {
  slug: "pengaturan-surat",
  judul: "Menyiapkan kop dan nomor surat",
  ringkasan: "Dikerjakan sekali di awal, supaya semua surat memakai kop, kertas, dan pola nomor yang sama.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["kop surat", "nomor surat", "margin", "kertas", "hijriah", "format"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Surat → Pengaturan**, lalu pilih gambar kop.",
          teks: ["**Gambar Header** tampil di halaman pertama, **Gambar Footer** di bawah setiap halaman. Lebar idealnya 2480 piksel. Belum punya gambarnya? Lewati saja, nama dan kontak organisasi akan dipakai sebagai kop."],
          gambar: { berkas: "1-kop-surat", alt: "Tempat memilih gambar kop dan footer surat" },
        },
        {
          judul: "Tentukan ukuran kertas, font, dan jarak tepi.",
          teks: ["Pengaturan ini juga dipakai notulen, program kerja, dan laporan."],
          gambar: { berkas: "2-kertas-dan-margin", alt: "Pilihan kertas, font, dan margin" },
        },
        {
          judul: "Isi kota surat dan pilih bentuk tanggalnya.",
          teks: ["Pilih **Masehi saja**, atau **Masehi + Hijriah** untuk menampilkan dua tanggal."],
          gambar: { berkas: "3-tanggal", alt: "Kota surat dan pilihan bentuk tanggal" },
        },
        {
          judul: "Isi **Kode Organisasi** dan pola nomornya, lalu klik **Simpan Pengaturan**.",
          teks: ["Lihat tulisan **Contoh output** di bawah kolomnya. Itulah bentuk nomor surat Anda nanti."],
          gambar: { berkas: "4-nomor-surat", alt: "Pola nomor surat dengan contoh hasilnya" },
        },
      ],
    },
    {
      id: "arti-pola",
      judul: "Membaca pola nomor",
      teks: [
        "Kata di dalam kurung kurawal akan diganti otomatis. Yang paling sering dipakai:",
      ],
      tabel: {
        kepala: ["Tulisan", "Diganti dengan"],
        baris: [
          ["{number}", "Nomor urut, misalnya 001"],
          ["{type_code}", "Kode jenis surat, misalnya UND"],
          ["{org_code}", "Kode organisasi Anda"],
          ["{month_roman}", "Bulan dalam angka Romawi"],
          ["{year}", "Tahun surat"],
        ],
      },
    },
    {
      id: "lanjut",
      judul: "Setelah ini",
      teks: [
        "Lanjutkan dengan [membuat jenis dan template surat](jenis-dan-template-surat).",
      ],
    },
  ],
};
