import type { Kelompok, Panduan, Pembaca } from "./tipe";
import { alamatKirim } from "./panduan/alamat-kirim";
import { ambilSendiri } from "./panduan/ambil-sendiri";
import { artiIstilah } from "./panduan/arti-istilah";
import { berbelanja } from "./panduan/berbelanja";
import { berdonasi } from "./panduan/berdonasi";
import { bergabungKeForum } from "./panduan/bergabung-ke-forum";
import { berqurban } from "./panduan/berqurban";
import { caraMenambahAnggota } from "./panduan/cara-menambah-anggota";
import { daftarAkunUmum } from "./panduan/daftar-akun-umum";
import { daftarAnggotaIkpm } from "./panduan/daftar-anggota-ikpm";
import { direktoriAnggota } from "./panduan/direktori-anggota";
import { eksporAnggota } from "./panduan/ekspor-anggota";
import { fotoSaya } from "./panduan/foto-saya";
import { hakAksesPengurus } from "./panduan/hak-akses-pengurus";
import { ikutProgramSinergi } from "./panduan/ikut-program-sinergi";
import { imporAnggotaExcel } from "./panduan/impor-anggota-excel";
import { kodeAktivasiAnggota } from "./panduan/kode-aktivasi-anggota";
import { konfirmasiPembayaran } from "./panduan/konfirmasi-pembayaran";
import { lupaPasswordAkun } from "./panduan/lupa-password-akun";
import { masukDashboardPertamaKali } from "./panduan/masuk-dashboard-pertama-kali";
import { masukKeAkun } from "./panduan/masuk-ke-akun";
import { melengkapiDataDiri } from "./panduan/melengkapi-data-diri";
import { memakaiVoucher } from "./panduan/memakai-voucher";
import { membuatPeriodeKepengurusan } from "./panduan/membuat-periode-kepengurusan";
import { memeriksaKeaslian } from "./panduan/memeriksa-keaslian";
import { menambahPengurus } from "./panduan/menambah-pengurus";
import { menambahStaf } from "./panduan/menambah-staf";
import { mencariMenyaringAnggota } from "./panduan/mencari-menyaring-anggota";
import { mendaftarEvent } from "./panduan/mendaftar-event";
import { mengakhiriAksesPengurus } from "./panduan/mengakhiri-akses-pengurus";
import { mengaktifkanAkun } from "./panduan/mengaktifkan-akun";
import { mengaturDivisi } from "./panduan/mengatur-divisi";
import { mengenalDashboard } from "./panduan/mengenal-dashboard";
import { mengisiDataPesantren } from "./panduan/mengisi-data-pesantren";
import { mengisiDataProfesional } from "./panduan/mengisi-data-profesional";
import { mengisiDataUsaha } from "./panduan/mengisi-data-usaha";
import { mengubahDataAnggota } from "./panduan/mengubah-data-anggota";
import { menjadiMitra } from "./panduan/menjadi-mitra";
import { menyetujuiPendaftar } from "./panduan/menyetujui-pendaftar";
import { menyetujuiPerubahanData } from "./panduan/menyetujui-perubahan-data";
import { mulaiDariMana } from "./panduan/mulai-dari-mana";
import { naikJadiAnggota } from "./panduan/naik-jadi-anggota";
import { pengaturanKeanggotaan } from "./panduan/pengaturan-keanggotaan";
import { pengenalanJalakarta } from "./panduan/pengenalan-jalakarta";
import { pengumumanDanLonceng } from "./panduan/pengumuman-dan-lonceng";
import { programSinergi } from "./panduan/program-sinergi";
import { riwayatTransaksi } from "./panduan/riwayat-transaksi";
import { sejarahKetua } from "./panduan/sejarah-ketua";
import { sinergiAnggota } from "./panduan/sinergi-anggota";
import { tandaTanganLewatTautan } from "./panduan/tanda-tangan-lewat-tautan";
import { tiketSaya } from "./panduan/tiket-saya";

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
    id: "akun-anggota", judul: "Akun", pembaca: "anggota",
    panduan: [
      daftarAnggotaIkpm,
      daftarAkunUmum,
      masukKeAkun,
      lupaPasswordAkun,
      mengaktifkanAkun,
      naikJadiAnggota,
    ],
  },
  {
    id: "data-saya", judul: "Data saya", pembaca: "anggota",
    panduan: [
      melengkapiDataDiri,
      mengisiDataUsaha,
      mengisiDataProfesional,
      mengisiDataPesantren,
      alamatKirim,
      fotoSaya,
      menyetujuiPerubahanData,
    ],
  },
  {
    id: "organisasi-saya", judul: "Organisasi dan jaringan", pembaca: "anggota",
    panduan: [
      bergabungKeForum,
      sinergiAnggota,
      ikutProgramSinergi,
      direktoriAnggota,
      pengumumanDanLonceng,
    ],
  },
  {
    id: "belanja-donasi", judul: "Belanja dan donasi", pembaca: "anggota",
    panduan: [
      berbelanja,
      ambilSendiri,
      memakaiVoucher,
      berdonasi,
      berqurban,
      konfirmasiPembayaran,
      riwayatTransaksi,
      menjadiMitra,
    ],
  },
  {
    id: "event-anggota", judul: "Event", pembaca: "anggota",
    panduan: [
      mendaftarEvent,
      tiketSaya,
    ],
  },
  {
    id: "surat-anggota", judul: "Surat dan tanda tangan", pembaca: "anggota",
    panduan: [
      tandaTanganLewatTautan,
      memeriksaKeaslian,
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
