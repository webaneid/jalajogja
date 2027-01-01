import type { Panduan } from "../../tipe";

export const membuatEvent: Panduan = {
  slug: "membuat-event",
  judul: "Membuat acara dan tiket",
  ringkasan: "Dari judul sampai pendaftaran dibuka, untuk acara gratis maupun berbayar.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang mengadakan acara.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses penuh ke Event.",
  kataKunci: ["event", "agenda", "kegiatan", "pendaftaran", "tiket", "kuota"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Event → Acara**, lalu klik **Event Baru**.",
          gambar: { berkas: "1-event-baru", alt: "Tombol Event Baru" },
        },
        {
          judul: "Isi judulnya.",
          teks: ["Belum selesai tapi mau ditinggal? Klik **Simpan Draft**."],
          gambar: { berkas: "2-judul", alt: "Judul acara dan tombol Simpan Draft" },
        },
        {
          judul: "Isi waktu, tempat, dan penyelenggara.",
          teks: ["Pilih **Offline**, **Online**, atau **Hybrid** sesuai acaranya."],
          gambar: { berkas: "3-waktu-dan-tempat", alt: "Waktu dan tempat acara" },
        },
        {
          judul: "Atur apa yang tampil di halaman acara.",
          teks: ["Di sini juga ada pilihan agar pendaftar harus disetujui dulu, dan pertanyaan tambahan seperti ukuran kaus."],
          gambar: { berkas: "4-pengaturan-tampilan", alt: "Pilihan daftar peserta, sisa kuota, dan persetujuan" },
        },
        {
          judul: "Klik **Tambah Tiket**, lalu isi nama, harga, dan kuotanya.",
          teks: ["Wajib ada minimal satu tiket, termasuk untuk acara gratis."],
          gambar: { berkas: "5-tiket", alt: "Tiket berbayar dengan kuota 60" },
        },
        {
          judul: "Pilih gambar cover, lalu klik **Publikasikan**.",
          gambar: { berkas: "6-publikasikan", alt: "Gambar cover dan tombol Publikasikan" },
        },
        {
          judul: "Lihat hasilnya di website.",
          gambar: { berkas: "7-di-website", alt: "Halaman acara yang dilihat calon peserta" },
        },
      ],
    },
    {
      id: "siapa",
      judul: "Siapa yang boleh membeli tiket?",
      poin: [
        "Tanpa pilihan apa pun: siapa saja.",
        "**Wajib Anggota Terdaftar**: hanya anggota organisasi ini.",
        "**Wajib Terdaftar (Umum)**: siapa saja, asalkan punya akun dan sudah masuk.",
        "Satu acara boleh punya beberapa tiket, misalnya harga anggota dan harga umum.",
      ],
    },
    {
      id: "lanjut",
      judul: "Setelah pendaftaran dibuka",
      teks: [
        "Lanjut ke [Mengelola peserta acara](peserta-event).",
      ],
    },
  ],
};
