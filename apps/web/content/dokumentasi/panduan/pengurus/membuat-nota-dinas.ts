import type { Panduan } from "../../tipe";

export const membuatNotaDinas: Panduan = {
  slug: "membuat-nota-dinas",
  judul: "Membuat nota dinas",
  ringkasan: "Pesan resmi antarpengurus di dalam organisasi.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Surat.",
  kataKunci: ["memo", "nota internal", "pesan internal"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Surat → Nota Dinas**, lalu klik **Nota Dinas Baru**.",
          gambar: { berkas: "1-nota-baru", alt: "Tombol Nota Dinas Baru" },
        },
        {
          judul: "Isi nomor, perihal, dan penerimanya.",
          teks: ["Kalau tombol **Generate** belum bisa diklik, pilih jenis suratnya dulu, atau ketik nomornya sendiri."],
          gambar: { berkas: "2-isi-nota", alt: "Nomor, perihal, dan penerima nota dinas" },
        },
        {
          judul: "Tulis pesannya.",
          gambar: { berkas: "3-isi-pesan", alt: "Isi nota dinas di lembar kertas" },
        },
        {
          judul: "Klik **Simpan Draft**, lalu klik **Kirim Surat** di halaman yang terbuka.",
          gambar: { berkas: "4-kirim", alt: "Tombol Kirim Surat pada nota yang sudah disimpan" },
        },
        {
          judul: "Nota berstatus **Terkirim**.",
          gambar: { berkas: "5-terkirim", alt: "Nota dinas berstatus Terkirim" },
        },
      ],
    },
    {
      id: "catatan",
      judul: "Yang perlu diketahui",
      teks: [
        "Nota dinas tidak dihitung di rekap surat masuk dan keluar.",
      ],
    },
  ],
};
