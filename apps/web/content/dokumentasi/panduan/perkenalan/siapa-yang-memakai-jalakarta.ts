import type { Panduan } from "../../tipe";

export const siapaYangMemakaiJalakarta: Panduan = {
  slug: "siapa-yang-memakai-jalakarta",
  judul: "Siapa saja yang memakai Jalakarta?",
  ringkasan: "Anggota, pengurus, produsen, atau pengunjung. Kenali Anda termasuk yang mana.",
  diperbarui: "2027-01-01",
  untuk: "Siapa saja yang baru mengenal Jalakarta.",
  akses: "Tidak perlu akun untuk membaca panduan ini.",
  kataKunci: ["peran", "anggota", "pengurus", "produsen", "pengunjung", "cabang", "forum", "angkatan", "marhalah"],
  bagian: [
    {
      id: "peran",
      judul: "Anda termasuk yang mana?",
      tabel: {
        kepala: ["Peran", "Siapa orangnya", "Mulai dari"],
        baris: [
          ["Pengunjung", "Siapa saja yang membuka website organisasi. Boleh berbelanja, berdonasi, atau mendaftar acara yang terbuka untuk umum.", "Dokumentasi Anggota"],
          ["Anggota", "Alumni yang datanya terdaftar dan punya akun.", "Dokumentasi Anggota"],
          ["Pengurus", "Orang yang diberi akses dashboard: ketua, sekretaris, bendahara, pengurus divisi, atau staf.", "Dokumentasi Pengurus"],
          ["Produsen", "Pemilik barang yang dijual di toko organisasi.", "Dokumentasi Produsen"],
        ],
      },
    },
    {
      id: "boleh-lebih",
      judul: "Boleh lebih dari satu",
      teks: [
        "Seorang pengurus juga seorang anggota. Ia memakai akun yang sama untuk keduanya. Begitu juga produsen.",
      ],
    },
    {
      id: "organisasi",
      judul: "Tiga jenis organisasi",
      teks: [
        "Satu orang bisa menjadi anggota beberapa organisasi dengan satu akun. Keuangan, surat, dan isi website tiap organisasi terpisah; pengurus organisasi lain tidak bisa membukanya.",
      ],
      poin: [
        "**Cabang**: organisasi IKPM di satu wilayah.",
        "**Forum**: komunitas dengan minat yang sama, misalnya forum bisnis atau olahraga. Anggotanya mendaftar sendiri.",
        "**Angkatan** (marhalah): alumni yang lulus pada tahun yang sama.",
      ],
    },
    {
      id: "lanjut",
      judul: "Langkah berikutnya",
      poin: [
        "Anggota: [Mendaftar sebagai anggota IKPM](daftar-anggota-ikpm)",
        "Pengurus: [Saya harus mulai dari mana?](mulai-dari-mana)",
        "Organisasinya belum terdaftar: [Mendaftarkan organisasi ke Jalakarta](mendaftarkan-organisasi)",
      ],
    },
  ],
};
