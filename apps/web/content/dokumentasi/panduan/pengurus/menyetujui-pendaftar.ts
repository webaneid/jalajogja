import type { Panduan } from "../../tipe";

export const menyetujuiPendaftar: Panduan = {
  slug: "menyetujui-pendaftar",
  judul: "Menyetujui atau menolak pendaftar",
  ringkasan: "Memeriksa orang yang mendaftar sendiri lewat website, lalu menerima atau menolaknya.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus forum yang memeriksa pendaftar baru.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin mengubah data Anggota.",
  kataKunci: ["approve", "pending", "pendaftaran", "terima", "tolak", "calon anggota", "tangguhkan"],
  bagian: [
    {
      id: "kapan",
      judul: "Kapan ini dipakai",
      teks: ["Di organisasi jenis **forum**, Anda bisa mewajibkan persetujuan untuk setiap pendaftar. Cara menyalakannya ada di [Pengaturan keanggotaan](pengaturan-keanggotaan)."],
    },
    {
      id: "periksa",
      judul: "Periksa dan putuskan",
      langkah: [
        {
          judul: "Buka **Anggota**, lalu pilih **Anggota Pending**.",
          teks: ["Angka di sebelahnya menunjukkan berapa orang yang menunggu."],
          gambar: { berkas: "1-anggota-pending", alt: "Daftar Anggota Pending berisi dua pendaftar yang menunggu persetujuan" },
        },
        {
          judul: "Klik namanya untuk memeriksa datanya.",
          teks: ["Cocokkan nomor stambuk dan tahun lulusnya. Kalau ragu, hubungi orangnya dulu."],
          gambar: { berkas: "2-periksa-data", alt: "Data pendaftar Laila Nurhayati dengan tombol Setujui dan Tolak ditandai" },
        },
        {
          judul: "Klik **Setujui** atau **Tolak**, lalu klik **Ya**.",
          gambar: { berkas: "3-konfirmasi", alt: "Pertanyaan konfirmasi Setujui dengan tombol Ya ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Statusnya berubah menjadi **Aktif**. Kalau nomor anggota forum dinyalakan, nomornya langsung dibuat."],
      gambar: { berkas: "4-hasil", alt: "Laila Nurhayati berstatus Aktif dengan nomor anggota forum" },
    },
    {
      id: "berubah-pikiran",
      judul: "Kalau berubah pikiran",
      teks: [
        "Pendaftar yang ditolak tetap ada di **Anggota Pending**. Klik **Setujui Kembali** untuk menerimanya.",
        "Anggota yang sudah aktif bisa dihentikan sementara dengan **Tangguhkan**, lalu dipulihkan dengan **Aktifkan Kembali**.",
      ],
      gambar: { berkas: "5-ditolak", alt: "Pendaftar berstatus Ditolak dengan tombol Setujui Kembali ditandai" },
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Anggota hasil impor Excel tidak ada di Anggota Pending", solusi: "Halaman itu hanya berisi orang yang mendaftar sendiri. Untuk hasil impor, buka **Data Anggota** lalu klik saringan **Menunggu Persetujuan**." },
      ],
    },
  ],
};
