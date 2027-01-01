/**
 * Bentuk isi dokumentasi pengguna (jalakarta.com/dokumentasi). Tanpa HTML mentah.
 * Di dalam teks: **tebal** untuk nama tombol/menu, [tulisan](slug-panduan) untuk tautan antarpanduan, [tulisan](/privasi) untuk halaman jalakarta.com.
 */
export type Gambar = {
  /** Nama berkas tanpa akhiran, di public/gambar-dokumentasi/{slug}/. Versi HP: {berkas}-hp.webp */
  berkas: string;
  alt: string;
  /** Bagian ini memang tidak ada di HP, jadi versi HP-nya tidak dibuat. */
  hanyaKomputer?: true;
};

export type Langkah = { judul: string; teks?: string[]; gambar?: Gambar };
export type Masalah = { masalah: string; solusi: string };

export type Bagian = {
  id: string;
  judul: string;
  teks?: string[];
  langkah?: Langkah[];
  poin?: string[];
  gambar?: Gambar;
  masalah?: Masalah[];
  /** Setiap baris sama panjang dengan kepala */
  tabel?: { kepala: string[]; baris: string[][] };
};

export type Panduan = {
  slug: string;
  judul: string;
  ringkasan: string;
  /** YYYY-MM-DD */
  diperbarui: string;
  untuk: string;
  akses: string;
  /** Kata lain yang mungkin dicari pembaca */
  kataKunci?: string[];
  bagian: Bagian[];
};

/** Nama folder di panduan/ dan di alamat: /dokumentasi/{pembaca}/{slug} */
export type IdPembaca = "perkenalan" | "anggota" | "pengurus" | "produsen";
export type Kelompok = { id: string; judul: string; panduan: Panduan[] };
export type Pembaca = { id: IdPembaca; judul: string; keterangan: string; kelompok: Kelompok[] };
