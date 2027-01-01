import type { Panduan } from "../../tipe";

export const domainSendiri: Panduan = {
  slug: "domain-sendiri",
  judul: "Memakai domain sendiri",
  ringkasan: "Supaya website beralamat di nama Anda sendiri, misalnya namaorganisasi.or.id.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["custom domain", "DNS", "A record", "Cloudflare", "alamat website"],
  bagian: [
    {
      id: "sebelum",
      judul: "Sebelum mulai",
      poin: [
        "Beli dulu domainnya di penyedia domain.",
        "Pastikan Anda bisa masuk ke pengaturan DNS-nya. Kalau tidak paham, minta bantuan orang yang mengurus domain.",
      ],
    },
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Domain**.",
          gambar: { berkas: "1-halaman-domain", alt: "Halaman pengaturan domain" },
        },
        {
          judul: "Tulis nama domainnya tanpa https://, lalu klik **Simpan**.",
          gambar: { berkas: "2-isi-domain", alt: "Mengisi nama domain" },
        },
        {
          judul: "Ikuti petunjuk yang muncul di halaman pengaturan DNS milik Anda.",
          teks: ["Ada dua catatan yang harus ditambahkan: satu untuk **@** dan satu untuk **www**. Salin angkanya dari layar Anda."],
          gambar: { berkas: "3-petunjuk-dns", alt: "Petunjuk pengaturan DNS" },
        },
        {
          judul: "Hubungi pengelola Jalakarta.",
          teks: ["Pengelola memasang pengaman (HTTPS) supaya domain bisa dibuka. Biasanya selesai dalam 1×24 jam."],
        },
      ],
    },
    {
      id: "cloudflare",
      judul: "Kalau memakai Cloudflare",
      teks: [
        "Ubah gambar awannya menjadi abu-abu (**DNS only**), bukan oranye.",
      ],
    },
    {
      id: "masalah",
      judul: "Masalah yang sering muncul",
      masalah: [
        { masalah: "Statusnya masih menunggu atau gagal", solusi: "Perubahan DNS butuh waktu, paling lama sekitar 24 jam. Kalau lebih lama, periksa lagi dua catatan DNS-nya." },
        { masalah: "Apakah alamat lama mati?", solusi: "Tidak. Alamat di jalakarta.com tetap bisa dibuka." },
      ],
    },
  ],
};
