import type { Panduan } from "../../tipe";

export const mengaturDivisi: Panduan = {
  slug: "mengatur-divisi",
  judul: "Mengatur divisi dan hak aksesnya",
  ringkasan: "Membuat divisi, lalu menentukan menu apa saja yang boleh dikerjakan pengurus di dalamnya.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan sekretaris yang membagi tugas pengurus.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris** untuk membuat divisi. Mengatur hak akses divisi hanya **Owner** dan **Ketua**.",
  kataKunci: ["bidang", "departemen", "seksi", "izin", "hak akses", "induk divisi", "struktur"],
  bagian: [
    {
      id: "buat",
      judul: "Buat divisi",
      teks: ["Divisi selalu milik satu periode. Kalau belum ada, [buat periodenya dulu](membuat-periode-kepengurusan)."],
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Periode**, lalu klik **Divisi** di baris periodenya.",
          gambar: { berkas: "1-buka-divisi", alt: "Daftar periode dengan tautan Divisi pada Periode 2026–2028 ditandai" },
        },
        {
          judul: "Klik **Tambah Divisi**.",
          gambar: { berkas: "2-daftar-divisi", alt: "Daftar divisi Periode 2026–2028 dengan tombol Tambah Divisi ditandai" },
        },
        {
          judul: "Isi namanya, lalu klik **Simpan**.",
          teks: [
            "**Kode** adalah singkatan divisi, boleh dikosongkan. **Urutan** menentukan posisinya di daftar.",
            "Isi **Induk divisi** hanya kalau divisi ini berada di bawah divisi lain. Program kerjanya nanti disahkan oleh pengurus divisi induk.",
          ],
          gambar: { berkas: "3-isi-divisi", alt: "Formulir Divisi Baru berisi Divisi Pendidikan dengan tombol Simpan ditandai" },
        },
      ],
    },
    {
      id: "hak-akses",
      judul: "Tentukan hak aksesnya",
      langkah: [
        {
          judul: "Klik **Hak akses** di baris divisinya, pilih tingkat izin tiap menu, lalu klik **Simpan Hak Akses**.",
          teks: ["Beri seperlunya. Arti tiap tingkat ada di [Hak akses pengurus](hak-akses-pengurus)."],
          gambar: { berkas: "4-hak-akses", alt: "Pilihan hak akses Divisi Pendidikan dengan Event Full dan Dokumen Edit, tombol Simpan Hak Akses ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Izin ini berlaku untuk pengurus divisi yang diberi peran **Ikut Divisi**. Pengurus yang belum diberi akses dashboard tetap tidak bisa masuk."],
      gambar: { berkas: "5-hasil", alt: "Divisi Pendidikan muncul di daftar dengan hak akses Event dan Dokumen" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Divisi tidak bisa dihapus", solusi: "Masih ada pengurus, divisi bawahan, atau program kerja di dalamnya. Pindahkan dulu, atau nonaktifkan saja divisinya." },
      ],
    },
  ],
};
