import type { Panduan } from "../../tipe";

export const mencatatDonasi: Panduan = {
  slug: "mencatat-donasi",
  judul: "Mencatat donasi yang diterima langsung",
  ringkasan: "Untuk donasi tunai atau transfer yang tidak lewat website.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang menerima donasi.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Donasi.",
  kataKunci: ["donasi tunai", "input donasi", "manual", "donatur", "offline"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Donasi → Transaksi**, lalu klik **Input Donasi**.",
          gambar: { berkas: "1-input-donasi", alt: "Tombol Input Donasi" },
        },
        {
          judul: "Pilih campaign-nya dan isi nama donatur.",
          teks: ["Donatur tidak mau disebut? Nyalakan **Anonim**."],
          gambar: { berkas: "2-data-donatur", alt: "Campaign dan nama donatur" },
        },
        {
          judul: "Isi nominal dan cara bayarnya, lalu klik **Simpan Donasi**.",
          gambar: { berkas: "3-pembayaran", alt: "Nominal donasi dan tombol Simpan Donasi" },
        },
        {
          judul: "Klik **Lihat Detail**.",
          gambar: { berkas: "4-tercatat", alt: "Pemberitahuan bahwa donasi sudah dicatat" },
        },
        {
          judul: "Klik **Konfirmasi Diterima** setelah uangnya benar-benar ada.",
          teks: ["Baru setelah dikonfirmasi, jumlah terkumpul di campaign bertambah."],
          gambar: { berkas: "5-konfirmasi-diterima", alt: "Tombol Konfirmasi Diterima" },
        },
        {
          judul: "Status donasi menjadi lunas.",
          gambar: { berkas: "6-hasil", alt: "Donasi yang sudah dikonfirmasi" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Tombol Input Donasi tidak berfungsi atau tidak bisa disimpan", solusi: "Peran Bendahara bawaan hanya bisa **melihat** Donasi. Minta Ketua yang mencatat, atau minta hak aksesnya ditambah. Lihat [Hak akses pengurus](hak-akses-pengurus)." },
      ],
    },
  ],
};
