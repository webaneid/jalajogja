import type { Panduan } from "../../tipe";

export const mengisiLaporanTahunan: Panduan = {
  slug: "mengisi-laporan-tahunan",
  judul: "Mengisi Laporan Tahunan",
  ringkasan: "Dikerjakan per tab, tidak harus selesai dalam sehari.",
  diperbarui: "2027-01-01",
  untuk: "Sekretaris, dibantu Bendahara untuk bagian keuangan.",
  akses: "Ketua, Sekretaris, atau pengurus dengan akses ke Laporan Tahunan.",
  kataKunci: ["kegiatan", "program pokok", "keuangan laporan", "rencana", "foto kegiatan"],
  bagian: [
    {
      id: "kegiatan",
      judul: "Menambah kegiatan",
      langkah: [
        {
          judul: "Di tab **Kegiatan & Rapat**, klik **Tambah Kegiatan / Rapat**.",
          teks: ["Setiap Program Pokok sebaiknya punya paling sedikit satu kegiatan. Kotak kuning menandai yang belum ada."],
          gambar: { berkas: "1-tambah-kegiatan", alt: "Tab Kegiatan dan Rapat" },
        },
        {
          judul: "Pilih Program Pokok, lalu isi nama kegiatan dan tanggalnya.",
          gambar: { berkas: "2-isi-kegiatan", alt: "Formulir kegiatan baru" },
        },
        {
          judul: "Tulis hasilnya, tambahkan foto, lalu klik **Simpan**.",
          teks: ["Satu kegiatan boleh memuat sampai 12 foto."],
          gambar: { berkas: "3-foto-dan-simpan", alt: "Foto kegiatan dan tombol Simpan" },
        },
      ],
    },
    {
      id: "profil",
      judul: "Memeriksa profil",
      teks: [
        "Isian bertanda **otomatis** diambil dari data organisasi. Kalau diubah di sini, yang berubah hanya laporan ini. Kosongkan isiannya untuk kembali ke nilai otomatis.",
      ],
      gambar: { berkas: "4-profil", alt: "Identitas organisasi yang terisi otomatis" },
    },
    {
      id: "keuangan",
      judul: "Mengisi keuangan",
      teks: [
        "Di tab **Administrasi & Keuangan**, isi saldo awal, pemasukan, dan pengeluaran selama setahun. Angka ini **tidak** diambil dari menu Keuangan, jadi cocokkan dengan catatan Bendahara. Rincian dan rekap bulanan bisa ditambahkan di bagian **Lampiran Keuangan**.",
      ],
      gambar: { berkas: "5-keuangan", alt: "Angka keuangan di dalam laporan" },
    },
    {
      id: "rencana",
      judul: "Menulis rencana tahun berikutnya",
      teks: [
        "Di tab **Capaian & Rencana**, klik **Tambah rencana** untuk setiap kegiatan yang akan datang.",
      ],
      gambar: { berkas: "6-rencana", alt: "Satu baris rencana kegiatan" },
    },
    {
      id: "penting",
      judul: "Jangan lupa menyimpan",
      teks: [
        "Klik **Simpan** sebelum pindah ke tab lain. Setiap tab disimpan sendiri-sendiri.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Kegiatan atau rapat tidak bisa diubah", solusi: "Asalnya dari Program Kerja atau Notulensi. Ubah di menu asalnya, laporan akan ikut berubah." },
        { masalah: "Ada program yang memang tidak berjalan", solusi: "Tulis alasannya di tab **Evaluasi Program**." },
      ],
    },
  ],
};
