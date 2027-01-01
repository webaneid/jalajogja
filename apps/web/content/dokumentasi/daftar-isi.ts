import type { Pembaca, Panduan } from "./tipe";
import { anggota } from "./panduan/anggota/daftar";
import { pengurus } from "./panduan/pengurus/daftar";
import { perkenalan } from "./panduan/perkenalan/daftar";
import { produsen } from "./panduan/produsen/daftar";

/** Urutan di sini = urutan menu. Tombol sebelumnya/berikutnya tetap di dalam satu pembaca. */
export const DAFTAR_ISI: Pembaca[] = [
  { id: "perkenalan", judul: "Perkenalan", keterangan: "Apa itu Jalakarta, siapa yang memakainya, dan apa saja yang bisa dilakukan.", kelompok: perkenalan },
  { id: "anggota", judul: "Anggota", keterangan: "Membuat akun, melengkapi data diri, belanja, donasi, dan ikut acara.", kelompok: anggota },
  { id: "pengurus", judul: "Pengurus", keterangan: "Mengelola anggota, website, surat, keuangan, dan kegiatan organisasi lewat dashboard.", kelompok: pengurus },
  { id: "produsen", judul: "Produsen", keterangan: "Mengelola produk, mengirim pesanan, dan mencairkan dana penjualan.", kelompok: produsen },
];

export const panduanPembaca = (p: Pembaca): Panduan[] => p.kelompok.flatMap((k) => k.panduan);
export const cariPembaca = (id: string) => DAFTAR_ISI.find((p) => p.id === id);
export const SEMUA_PANDUAN: Panduan[] = DAFTAR_ISI.flatMap(panduanPembaca);

/** Slug unik di semua folder, jadi tautan di dalam teks cukup menyebut slug. */
const FOLDER = new Map(DAFTAR_ISI.flatMap((p) => panduanPembaca(p).map((g) => [g.slug, p.id] as const)));
export const alamatPanduan = (slug: string) => `/dokumentasi/${FOLDER.get(slug)}/${slug}`;
