import type { Panduan } from "../../tipe";

export const mengirimPesanan: Panduan = {
  slug: "mengirim-pesanan",
  judul: "Mengirim pesanan",
  ringkasan: "Memproses, mencetak label, mengisi resi, sampai pesanan diterima.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengemas dan mengirim barang.",
  akses: "Ketua, atau pengurus dengan akses penuh ke Toko.",
  kataKunci: ["resi", "label", "kurir", "packing", "pengiriman", "cetak", "awb"],
  bagian: [
    {
      id: "tahap",
      judul: "Lima tahap pengiriman",
      teks: [
        "**Menunggu → Diproses → Dikemas → Dikirim → Diterima.** Pembeli bisa melihat tahap ini di akunnya.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka pesanan yang sudah lunas, lalu klik **Proses Pesanan**.",
          gambar: { berkas: "1-proses-pesanan", alt: "Tombol Proses Pesanan" },
        },
        {
          judul: "Klik **Cetak Label**.",
          gambar: { berkas: "2-cetak-label", alt: "Tombol Cetak Label" },
        },
        {
          judul: "Pilih ukuran kertasnya.",
          teks: ["**Kertas Biasa** untuk printer rumahan, **Kertas Thermal** untuk printer stiker. File PDF akan terbuka, dan pesanan otomatis menjadi **Dikemas**."],
          gambar: { berkas: "3-pilih-kertas", alt: "Pilihan ukuran label" },
        },
        {
          judul: "Setelah paket diserahkan ke kurir, isi **Nomor Resi**, lalu klik **Kirim**.",
          gambar: { berkas: "4-isi-resi", alt: "Kolom nomor resi" },
        },
        {
          judul: "Pesanan menjadi **Dikirim**.",
          teks: ["Kalau nomornya salah, perbaiki di kolom resi lalu klik **Simpan**. Setelah pembeli menerima barangnya, klik **Konfirmasi Diterima**."],
          gambar: { berkas: "5-dikirim", alt: "Pesanan yang sudah dikirim" },
        },
      ],
    },
    {
      id: "tanpa-label",
      judul: "Tidak perlu label?",
      teks: [
        "Klik **Selesai Packing** untuk langsung ke tahap Dikemas.",
      ],
    },
  ],
};
