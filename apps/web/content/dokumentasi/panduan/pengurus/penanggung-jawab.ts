import type { Panduan } from "../../tipe";

export const penanggungJawab: Panduan = {
  slug: "penanggung-jawab",
  judul: "Menunjuk penanggung jawab harian",
  ringkasan: "Pengurus yang ditunjuk menerima ringkasan pekerjaan setiap hari, jadi tidak perlu terus membuka dashboard.",
  diperbarui: "2027-01-01",
  untuk: "Ketua organisasi.",
  akses: "Pemilik atau Ketua.",
  kataKunci: ["PJ", "bendahara", "ringkasan harian", "pengingat pengurus"],
  bagian: [
    {
      id: "langkah",
      judul: "Langkahnya",
      langkah: [
        {
          judul: "Buka **Pengaturan → Notifikasi**, turun ke bagian **Keuangan**, nyalakan, klik **Tambah penerima**, lalu pilih orangnya.",
          teks: ["Bisa memilih pengurus, divisi, atau nomor lain."],
          gambar: { berkas: "1-penerima-keuangan", alt: "Memilih penerima ringkasan keuangan" },
        },
        {
          judul: "Atur juga bagian lain yang dipakai, lalu klik **Simpan**.",
          gambar: { berkas: "2-simpan", alt: "Tombol Simpan penanggung jawab" },
        },
      ],
    },
    {
      id: "jadwal",
      judul: "Kapan ringkasannya dikirim?",
      teks: [
        "Kalau tidak ada yang perlu dikerjakan, tidak ada pesan yang dikirim.",
      ],
      tabel: {
        kepala: ["Bagian", "Isinya", "Jam"],
        baris: [
          ["Keuangan", "Pembayaran yang belum diperiksa", "13.00, 16.00, 18.00"],
          ["Keanggotaan", "Anggota baru yang perlu ditindaklanjuti", "16.00"],
          ["Toko", "Pesanan yang sudah dibayar tapi belum diproses", "16.00"],
          ["Donasi", "Donasi yang masuk hari itu", "16.00"],
          ["Event", "Pendaftar event baru", "16.00"],
        ],
      },
    },
    {
      id: "bendahara",
      judul: "Khusus bendahara",
      poin: [
        "Ringkasan keuangan berisi tautan untuk memeriksa pembayaran langsung dari HP.",
        "Tautan itu dibuka dengan **4 angka terakhir nomor HP** penerima, jadi nomornya wajib terisi.",
        "Jangan meneruskan tautannya ke orang lain.",
        "Tambahkan **penanggung jawab cadangan** untuk berjaga-jaga kalau bendahara berhalangan.",
      ],
    },
  ],
};
