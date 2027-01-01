import type { Panduan } from "../../tipe";

export const imporAnggotaExcel: Panduan = {
  slug: "impor-anggota-excel",
  judul: "Memasukkan banyak anggota dari Excel",
  ringkasan: "Punya daftar anggota di Excel? Masukkan sekaligus, tanpa mengetik satu per satu.",
  diperbarui: "2027-01-01",
  untuk: "Pengurus yang ingin memindahkan data anggota dari Excel.",
  akses: "**Owner**, **Ketua**, **Sekretaris**, atau pengurus lain yang diberi izin mengubah data Anggota.",
  kataKunci: ["import", "upload", "excel", "xlsx", "massal", "banyak", "template", "pindah data"],
  bagian: [
    {
      id: "siapkan",
      judul: "Siapkan berkasnya",
      langkah: [
        {
          judul: "Buka **Anggota**, pilih **Data Anggota**, lalu klik **Import Anggota**.",
          gambar: { berkas: "1-import-anggota", alt: "Halaman Data Anggota dengan tombol Import Anggota ditandai" },
        },
        {
          judul: "Klik **Unduh Template Excel**, lalu buka berkasnya.",
          teks: ["Di dalamnya ada lembar **Panduan** yang menjelaskan isi tiap kolom."],
          gambar: { berkas: "2-unduh-template", alt: "Halaman Import Anggota dengan tombol Unduh Template Excel ditandai" },
        },
        {
          judul: "Isi data anggota di lembar **ANGGOTA RESMI**, lalu simpan.",
          teks: [
            "Hapus dulu baris contohnya. Jangan mengubah judul kolom.",
            "Hanya **Nama** yang wajib, tetapi semakin lengkap semakin baik. Tanggal ditulis seperti 1990-05-17 atau 17/05/1990.",
          ],
        },
      ],
    },
    {
      id: "unggah",
      judul: "Unggah dan periksa",
      langkah: [
        {
          judul: "Pilih berkasnya, lalu klik **Upload & Preview**.",
          teks: ["Tenang, di tahap ini belum ada yang disimpan. Satu berkas maksimal 5.000 baris."],
          gambar: { berkas: "3-pilih-file", alt: "Berkas data-anggota.xlsx sudah dipilih dan tombol Upload & Preview ditandai" },
        },
        {
          judul: "Periksa hasilnya baris demi baris, lalu klik **Proses**.",
          teks: [
            "Baca kolom **Catatan**. Kalau ada baris yang tidak ingin dimasukkan, centang **Skip**.",
            "Kalau kesalahannya banyak, lebih mudah memperbaiki berkas Excel-nya lalu mengunggah ulang.",
          ],
          gambar: { berkas: "4-periksa", alt: "Hasil pemeriksaan berisi baris Siap, Sudah Ada, dan Error, dengan tombol Proses ditandai" },
        },
        {
          judul: "Tunggu sampai muncul **Import Selesai**.",
          gambar: { berkas: "5-selesai", alt: "Pesan Import Selesai dengan jumlah anggota baru, anggota yang dilengkapi, dan baris yang dilewati" },
        },
      ],
    },
    {
      id: "arti-status",
      judul: "Arti status tiap baris",
      poin: [
        "**Siap**: akan ditambahkan sebagai anggota baru.",
        "**Perlu Review**: ada isian yang perlu Anda pilih atau pastikan dulu.",
        "**Sudah Ada**: orangnya sudah terdaftar. Data yang masih kosong akan dilengkapi.",
        "**Error**: tidak bisa dimasukkan, misalnya karena namanya kosong.",
      ],
    },
    {
      id: "setujui",
      judul: "Di forum, setujui setelah impor",
      teks: ["Di organisasi jenis forum, anggota hasil impor berstatus **Menunggu Persetujuan**. Mereka **tidak muncul** di menu **Anggota Pending**."],
      langkah: [
        {
          judul: "Di **Data Anggota**, klik **Menunggu Persetujuan**, lalu klik **Setujui** di tiap nama.",
          gambar: { berkas: "6-setujui", alt: "Daftar anggota Menunggu Persetujuan hasil impor dengan tombol Setujui ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Catatan berbunyi: Profesi tidak dikenali", solusi: "Isian itu harus sama persis dengan pilihan yang tersedia di aplikasi. Anggotanya tetap masuk, hanya profesinya yang kosong. Anda bisa melengkapinya nanti." },
        { masalah: "Anggota hasil impor belum bisa masuk", solusi: "Mereka belum punya akun. Kirim [kode aktivasi](kode-aktivasi-anggota) supaya bisa membuat password sendiri." },
      ],
    },
  ],
};
