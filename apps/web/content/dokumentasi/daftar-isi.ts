import type { Kelompok, Panduan, Pembaca } from "./tipe";
import { artiIstilah } from "./panduan/arti-istilah";
import { caraMenambahAnggota } from "./panduan/cara-menambah-anggota";
import { eksporAnggota } from "./panduan/ekspor-anggota";
import { hakAksesPengurus } from "./panduan/hak-akses-pengurus";
import { imporAnggotaExcel } from "./panduan/impor-anggota-excel";
import { kodeAktivasiAnggota } from "./panduan/kode-aktivasi-anggota";
import { masukDashboardPertamaKali } from "./panduan/masuk-dashboard-pertama-kali";
import { membuatPeriodeKepengurusan } from "./panduan/membuat-periode-kepengurusan";
import { menambahPengurus } from "./panduan/menambah-pengurus";
import { menambahStaf } from "./panduan/menambah-staf";
import { mencariMenyaringAnggota } from "./panduan/mencari-menyaring-anggota";
import { mengakhiriAksesPengurus } from "./panduan/mengakhiri-akses-pengurus";
import { mengaturDivisi } from "./panduan/mengatur-divisi";
import { mengenalDashboard } from "./panduan/mengenal-dashboard";
import { mengubahDataAnggota } from "./panduan/mengubah-data-anggota";
import { menyetujuiPendaftar } from "./panduan/menyetujui-pendaftar";
import { mulaiDariMana } from "./panduan/mulai-dari-mana";
import { pengaturanKeanggotaan } from "./panduan/pengaturan-keanggotaan";
import { pengenalanJalakarta } from "./panduan/pengenalan-jalakarta";
import { programSinergi } from "./panduan/program-sinergi";
import { sejarahKetua } from "./panduan/sejarah-ketua";

export const PEMBACA: { id: Pembaca; judul: string; keterangan: string }[] = [
  { id: "semua", judul: "Baru mengenal Jalakarta", keterangan: "Baca ini dulu kalau Anda belum pernah memakainya." },
  { id: "anggota", judul: "Saya anggota", keterangan: "Masuk ke akun, melengkapi data diri, belanja, donasi, dan ikut acara." },
  { id: "pengurus", judul: "Saya pengurus", keterangan: "Mengelola data anggota, website, surat, keuangan, dan kegiatan organisasi." },
  { id: "produsen", judul: "Saya produsen", keterangan: "Mengelola produk, mengirim pesanan, dan mencairkan dana penjualan." },
];

/** Urutan di sini = urutan menu dan tombol sebelumnya/berikutnya. */
export const DAFTAR_ISI: Kelompok[] = [
  {
    id: "memulai", judul: "Memulai", pembaca: "semua",
    panduan: [
      pengenalanJalakarta,
      mulaiDariMana,
      artiIstilah,
    ],
  },
  {
    id: "mulai-pengurus", judul: "Mulai", pembaca: "pengurus",
    panduan: [
      masukDashboardPertamaKali,
      mengenalDashboard,
      hakAksesPengurus,
    ],
  },
  {
    id: "anggota-pengurus", judul: "Anggota", pembaca: "pengurus",
    panduan: [
      caraMenambahAnggota,
      mencariMenyaringAnggota,
      mengubahDataAnggota,
      imporAnggotaExcel,
      eksporAnggota,
      menyetujuiPendaftar,
      kodeAktivasiAnggota,
      programSinergi,
      pengaturanKeanggotaan,
    ],
  },
  {
    id: "kepengurusan", judul: "Pengurus", pembaca: "pengurus",
    panduan: [
      membuatPeriodeKepengurusan,
      mengaturDivisi,
      menambahPengurus,
      menambahStaf,
      mengakhiriAksesPengurus,
      sejarahKetua,
    ],
  },
];

export const SEMUA_PANDUAN: Panduan[] = DAFTAR_ISI.flatMap((k) => k.panduan);

export const cariPanduan = (slug: string) => SEMUA_PANDUAN.find((p) => p.slug === slug);

export const alamatPanduan = (slug: string) => `/dokumentasi/${slug}`;
