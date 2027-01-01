import type { Panduan } from "../../tipe";

export const notifikasiPelanggan: Panduan = {
  slug: "notifikasi-pelanggan",
  judul: "Mengatur pemberitahuan otomatis",
  ringkasan: "Tentukan kabar apa yang dikirim ke pembeli, donatur, dan anggota, dan lewat mana.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["notifikasi", "email otomatis", "pengingat", "kanal"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Notifikasi**, lalu pilih kanalnya.",
          teks: ["**Email dulu** paling aman. WhatsApp hanya dipakai kalau emailnya tidak ada atau gagal terkirim."],
          gambar: { berkas: "1-pilih-kanal", alt: "Pilihan kanal pemberitahuan" },
        },
        {
          judul: "Nyalakan atau matikan email untuk setiap kejadian.",
          gambar: { berkas: "2-email-per-kejadian", alt: "Saklar email untuk setiap kejadian" },
        },
        {
          judul: "Klik **Simpan**.",
          gambar: { berkas: "3-simpan", alt: "Tombol Simpan pengaturan notifikasi" },
        },
      ],
    },
    {
      id: "lanjut",
      judul: "Pengaturan terkait",
      poin: [
        "[Menghubungkan WhatsApp organisasi](mengatur-whatsapp)",
        "[Menunjuk penanggung jawab](penanggung-jawab) supaya pengurus juga mendapat kabar",
      ],
    },
  ],
};
