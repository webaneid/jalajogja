import type { Panduan } from "../../tipe";

export const mengakhiriAksesPengurus: Panduan = {
  slug: "mengakhiri-akses-pengurus",
  judul: "Mengakhiri akses pengurus",
  ringkasan: "Mencabut akses dashboard seseorang yang berhenti, tanpa menghapus namanya dari riwayat.",
  diperbarui: "2027-01-01",
  untuk: "Ketua dan sekretaris saat ada pengurus yang mundur atau diganti.",
  akses: "**Owner**, **Ketua**, atau **Sekretaris**. Akses otomatis menurut periode hanya bisa dinyalakan **Owner**.",
  kataKunci: ["cabut akses", "berhenti", "mundur", "nonaktif", "ganti pengurus", "hapus pengurus", "keluar"],
  bagian: [
    {
      id: "cabut",
      judul: "Cabut akses satu orang",
      langkah: [
        {
          judul: "Buka **Pengurus**, lalu klik ikon pensil di baris orangnya.",
          gambar: { berkas: "1-pilih-pengurus", alt: "Daftar Pengurus dengan ikon pensil di baris Fauzan Azhari ditandai" },
        },
        {
          judul: "Lihat bagian **Akses Dashboard di Periode Ini**.",
          gambar: { berkas: "2-akses-sekarang", alt: "Bagian Akses Dashboard di Periode Ini menunjukkan peran Bendahara" },
        },
        {
          judul: "Ganti perannya menjadi **Tidak diberi akses**, lalu klik **Simpan Peran**.",
          teks: ["Ia langsung tidak bisa membuka dashboard. Akun anggotanya sendiri tetap berjalan seperti biasa."],
          gambar: { berkas: "3-cabut", alt: "Peran diubah menjadi Tidak diberi akses dengan tombol Simpan Peran ditandai" },
        },
        {
          judul: "Kalau ia juga berhenti dari jabatannya, klik **Non-aktifkan**.",
          teks: ["Jangan pilih **Hapus**, kecuali Anda memang salah memasukkan orang. Dengan dinonaktifkan, riwayatnya tetap ada."],
          gambar: { berkas: "4-nonaktifkan", alt: "Halaman Edit Pengurus dengan tombol Non-aktifkan ditandai" },
        },
      ],
    },
    {
      id: "hasil",
      judul: "Hasilnya",
      teks: ["Ikon di kolom **Aktif** berubah menjadi abu-abu."],
      gambar: { berkas: "5-hasil", alt: "Baris Fauzan Azhari dengan ikon Aktif berwarna abu-abu" },
    },
    {
      id: "otomatis",
      judul: "Akhiri otomatis saat periode selesai",
      teks: [
        "Owner bisa membuat akses berhenti sendiri ketika masa jabatan habis. Setelah dinyalakan, hanya Owner dan orang yang menjabat di periode aktif yang bisa masuk.",
        "Sebelum menyalakan, baca daftar akun yang akan kehilangan akses. Pastikan tidak ada yang masih bertugas.",
      ],
      langkah: [
        {
          judul: "Buka **Pengurus**, pilih **Pengaturan**, klik **Nyalakan**, lalu **Ya, nyalakan**.",
          gambar: { berkas: "6-ikut-periode", alt: "Bagian Akses dashboard mengikuti periode dengan tombol Nyalakan ditandai" },
        },
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Pengurus tidak bisa dihapus", solusi: "Ia sudah pernah menandatangani surat. Nonaktifkan saja, supaya surat lama tetap sah." },
        { masalah: "Saya tidak bisa mengubah peran sendiri", solusi: "Memang begitu, untuk mencegah salah klik. Minta bantuan Owner, Ketua, atau Sekretaris yang lain." },
      ],
    },
  ],
};
