import type { Panduan } from "../../tipe";

export const tiketSaya: Panduan = {
  slug: "tiket-saya",
  judul: "Menunjukkan tiket event",
  ringkasan: "Tiket dengan kode kotak-kotak (QR) untuk ditunjukkan ke panitia.",
  diperbarui: "2027-01-01",
  untuk: "Peserta yang mendaftar dengan akun.",
  akses: "Pendaftaran Anda sudah dikonfirmasi.",
  kataKunci: ["qr", "check in", "masuk acara", "tiket"],
  bagian: [
    {
      id: "langkah",
      judul: "Cara membuka tiket",
      langkah: [
        {
          judul: "Di halaman akun, buka **Event**, lalu klik acaranya.",
          gambar: { berkas: "1-riwayat-event", alt: "Riwayat event berisi Kelas Usaha Daring yang sudah dikonfirmasi" },
        },
        {
          judul: "Tunjukkan kode QR ke panitia saat datang.",
          teks: ["Terangkan layar HP supaya mudah dipindai. Simpan tangkapan layarnya untuk berjaga-jaga kalau sinyal jelek."],
          gambar: { berkas: "2-tiket", alt: "Tiket dengan kode QR dan data peserta" },
        },
      ],
    },
    {
      id: "jaga",
      judul: "Jangan dibagikan",
      teks: [
        "Siapa pun yang memegang kode itu bisa masuk memakai tiket Anda. Jangan mengunggahnya ke media sosial.",
      ],
    },
  ],
};
