import type { Panduan } from "../../tipe";

export const menyusunProgramKerja: Panduan = {
  slug: "menyusun-program-kerja",
  judul: "Menyusun program kerja",
  ringkasan: "Setiap divisi menulis rencananya, lalu mengajukannya kepada pimpinan.",
  diperbarui: "2027-01-01",
  untuk: "Koordinator dan anggota divisi.",
  akses: "Pengurus divisi untuk divisinya sendiri. Ketua, Sekretaris, dan Bendahara melihat semua divisi.",
  kataKunci: ["proker", "rencana", "anggaran", "ajukan", "renstra"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Program Kerja**, lalu klik **Tambah Program**.",
          gambar: { berkas: "1-tambah-program", alt: "Tombol Tambah Program" },
        },
        {
          judul: "Isi nama program, Program Pokok, dan tahunnya.",
          teks: ["**Program Pokok** adalah lima kelompok program dari Pimpinan Pusat IKPM. Keterangannya muncul di bawah pilihan."],
          gambar: { berkas: "2-identitas", alt: "Nama program dan Program Pokok" },
        },
        {
          judul: "Tulis tujuan, sasaran, dan targetnya.",
          teks: ["Target harus bisa diperiksa. Contohnya, \"hadir minimal 50 orang\", bukan \"banyak yang hadir\"."],
          gambar: { berkas: "3-tujuan-dan-target", alt: "Tujuan, sasaran, dan target program" },
        },
        {
          judul: "Pilih bulannya, lalu isi berapa kali dilaksanakan dan siapa penanggung jawabnya.",
          gambar: { berkas: "4-jadwal", alt: "Jadwal dan penanggung jawab" },
        },
        {
          judul: "Isi rencana anggaran, lalu klik **Simpan**.",
          gambar: { berkas: "5-anggaran", alt: "Rencana anggaran dan tombol Simpan" },
        },
        {
          judul: "Periksa sekali lagi, lalu klik **Ajukan**.",
          teks: ["Selama masih Draf, program bisa diubah dan dihapus."],
          gambar: { berkas: "6-ajukan", alt: "Tombol Ajukan" },
        },
        {
          judul: "Status berubah menjadi **Diajukan**. Tunggu keputusan pimpinan.",
          gambar: { berkas: "7-menunggu", alt: "Program yang menunggu pengesahan" },
        },
      ],
    },
    {
      id: "status",
      judul: "Arti status",
      tabel: {
        kepala: ["Status", "Artinya"],
        baris: [
          ["Draf", "Masih disusun, belum dikirim"],
          ["Diajukan", "Menunggu keputusan pimpinan"],
          ["Disahkan", "Disetujui dan siap dijalankan"],
        ],
      },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Program dikembalikan", solusi: "Baca catatan pimpinan di halaman programnya, perbaiki, lalu ajukan lagi." },
        { masalah: "Tidak bisa menambah program", solusi: "Anda harus tercatat di sebuah divisi pada periode yang aktif. Minta bantuan admin organisasi." },
      ],
    },
  ],
};
