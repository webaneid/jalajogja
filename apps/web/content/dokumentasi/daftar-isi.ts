import type { Kelompok, Panduan, Pembaca } from "./tipe";
import { caraMenambahAnggota } from "./panduan/cara-menambah-anggota";

export const PEMBACA: { id: Pembaca; judul: string; keterangan: string }[] = [
  { id: "anggota", judul: "Saya anggota", keterangan: "Masuk ke akun, melengkapi data diri, belanja, donasi, dan ikut acara." },
  { id: "pengurus", judul: "Saya pengurus", keterangan: "Mengelola data anggota, website, surat, keuangan, dan kegiatan organisasi." },
  { id: "produsen", judul: "Saya produsen", keterangan: "Mengelola produk, mengirim pesanan, dan mencairkan dana penjualan." },
];

/** Urutan di sini = urutan menu dan tombol sebelumnya/berikutnya. */
export const DAFTAR_ISI: Kelompok[] = [
  { id: "anggota-pengurus", judul: "Anggota", pembaca: "pengurus", panduan: [caraMenambahAnggota] },
];

export const SEMUA_PANDUAN: Panduan[] = DAFTAR_ISI.flatMap((k) => k.panduan);

export const cariPanduan = (slug: string) => SEMUA_PANDUAN.find((p) => p.slug === slug);

export const alamatPanduan = (slug: string) => `/dokumentasi/${slug}`;
