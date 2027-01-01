import type { Panduan } from "../../tipe";

export const artiIstilah: Panduan = {
  slug: "arti-istilah",
  judul: "Arti istilah",
  ringkasan: "Penjelasan singkat untuk kata-kata yang sering muncul di layar.",
  diperbarui: "2027-01-01",
  untuk: "Siapa saja yang menemukan kata yang terasa asing.",
  akses: "Tidak perlu akun untuk membaca panduan ini.",
  kataKunci: ["kamus", "pengertian", "maksud", "stambuk", "pending claim", "role", "tenant", "draft", "arsip"],
  bagian: [
    {
      id: "organisasi",
      judul: "Organisasi dan pengurus",
      poin: [
        "**Cabang**: organisasi IKPM di satu wilayah.",
        "**Forum**: komunitas tematik, misalnya forum bisnis. Anggotanya mendaftar sendiri atau ditambahkan pengurus.",
        "**Angkatan** (marhalah): alumni yang lulus pada tahun yang sama.",
        "**Tenant**: sebutan teknis untuk organisasi Anda. Kata ini masih muncul di beberapa halaman. Artinya sama saja dengan \"organisasi ini\".",
        "**Periode**: masa jabatan pengurus, misalnya 2026–2028.",
        "**Peran** atau **Role**: kumpulan izin seorang pengurus, misalnya Sekretaris atau Bendahara.",
        "**Owner**: pemegang akses tertinggi di dashboard organisasi.",
        "**Staf**: admin atau pegawai yang membantu, tetapi tidak masuk susunan pengurus.",
      ],
    },
    {
      id: "anggota",
      judul: "Anggota",
      poin: [
        "**Stambuk**: nomor santri semasa di Pondok Modern Gontor.",
        "**No. Anggota**: nomor anggota IKPM, berlaku di semua organisasi.",
        "**No. ID Forum**: nomor anggota khusus di satu forum.",
        "**Menunggu Persetujuan**: sudah mendaftar, tetapi pengurus belum menyetujui.",
        "**Pending Claim** atau **Belum Klaim Akun**: datanya sudah ada, tetapi orangnya belum punya akun untuk masuk.",
        "**Ditangguhkan**: keanggotaannya dihentikan sementara oleh pengurus.",
        "**Kode aktivasi**: kode sekali pakai agar anggota bisa membuat password sendiri.",
      ],
    },
    {
      id: "lainnya",
      judul: "Lainnya",
      poin: [
        "**Draft**: masih disimpan untuk pengurus, belum bisa dilihat umum.",
        "**Terbit**: sudah bisa dilihat umum.",
        "**Arsip**: sudah tidak dipakai, tetapi datanya masih ada.",
        "**Tagihan** (invoice): rincian yang harus dibayar setelah seseorang berbelanja, berdonasi, atau mendaftar acara.",
        "**SEO**: pengaturan judul dan keterangan yang muncul di Google. Boleh dikosongkan.",
      ],
    },
  ],
};
