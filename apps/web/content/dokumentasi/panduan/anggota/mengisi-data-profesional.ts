import type { Panduan } from "../../tipe";

export const mengisiDataProfesional: Panduan = {
  slug: "mengisi-data-profesional",
  judul: "Mengisi data pekerjaan",
  ringkasan: "Untuk ASN, pegawai, pendidik, dan yang membuka jasa profesional.",
  diperbarui: "2027-01-01",
  untuk: "Anggota yang bekerja, baik sebagai pegawai maupun membuka jasa sendiri.",
  akses: "Anda sudah masuk ke akun anggota.",
  kataKunci: ["profesional", "asn", "pegawai", "guru", "dosen", "dokter", "jasa"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara mengisi",
      langkah: [
        {
          judul: "Buka **Profesional**, lalu klik tombol tambah.",
          gambar: { berkas: "1-tambah", alt: "Halaman data profesional yang masih kosong dengan tombol tambah ditandai" },
        },
        {
          judul: "Pilih status pekerjaan, bidang, dan profesi, lalu isi tempat kerja.",
          gambar: { berkas: "2-pekerjaan", alt: "Formulir pekerjaan dengan status, bidang, profesi, dan instansi terisi" },
        },
        {
          judul: "Jawab pertanyaan **Apakah Anda membuka jasa profesional?**",
          teks: ["Pilih **Ya** kalau Anda menerima klien atau pasien. Formulirnya bertambah, dan data Anda tampil di direktori.", "Pilih **Tidak** kalau Anda pegawai biasa. Data Anda hanya dipakai untuk pendataan dan tidak tampil ke publik."],
          gambar: { berkas: "3-buka-jasa", alt: "Pertanyaan membuka jasa dengan pilihan Ya dan Tidak ditandai" },
        },
        {
          judul: "Isi kota tempat kerja, lalu klik **Simpan**.",
          gambar: { berkas: "4-simpan", alt: "Bagian bawah formulir dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: [
        "Pekerjaan Anda masuk ke daftar. Anda boleh menambahkan lebih dari satu.",
      ],
      gambar: { berkas: "5-tersimpan", alt: "Pekerjaan sebagai guru tampil di daftar" },
    },
  ],
};
