import type { Kelompok } from "../../tipe";
import { asalKirim } from "./asal-kirim";
import { caraMenambahAnggota } from "./cara-menambah-anggota";
import { checkInEvent } from "./check-in-event";
import { eksporAnggota } from "./ekspor-anggota";
import { hakAksesPengurus } from "./hak-akses-pengurus";
import { imporAnggotaExcel } from "./impor-anggota-excel";
import { kodeAktivasiAnggota } from "./kode-aktivasi-anggota";
import { laporanKeuangan } from "./laporan-keuangan";
import { masukDashboardPertamaKali } from "./masuk-dashboard-pertama-kali";
import { membuatCampaign } from "./membuat-campaign";
import { membuatEvent } from "./membuat-event";
import { membuatJurnal } from "./membuat-jurnal";
import { membuatPeriodeKepengurusan } from "./membuat-periode-kepengurusan";
import { membuatTagihan } from "./membuat-tagihan";
import { membuatVoucher } from "./membuat-voucher";
import { memverifikasiPembayaran } from "./memverifikasi-pembayaran";
import { menambahPengurus } from "./menambah-pengurus";
import { menambahStaf } from "./menambah-staf";
import { mencariMenyaringAnggota } from "./mencari-menyaring-anggota";
import { mencatatDonasi } from "./mencatat-donasi";
import { mencatatPemasukan } from "./mencatat-pemasukan";
import { mencatatPengeluaran } from "./mencatat-pengeluaran";
import { mengakhiriAksesPengurus } from "./mengakhiri-akses-pengurus";
import { mengaturDivisi } from "./mengatur-divisi";
import { mengelolaPesanan } from "./mengelola-pesanan";
import { mengelolaProduk } from "./mengelola-produk";
import { mengelolaProdusen } from "./mengelola-produsen";
import { mengenalDashboard } from "./mengenal-dashboard";
import { mengirimPesanan } from "./mengirim-pesanan";
import { mengubahDataAnggota } from "./mengubah-data-anggota";
import { menyalurkanDonasi } from "./menyalurkan-donasi";
import { menyetujuiPendaftar } from "./menyetujui-pendaftar";
import { menyiapkanAkunKeuangan } from "./menyiapkan-akun-keuangan";
import { mulaiDariMana } from "./mulai-dari-mana";
import { pencairanProdusen } from "./pencairan-produsen";
import { pengaturanKeanggotaan } from "./pengaturan-keanggotaan";
import { pengaturanToko } from "./pengaturan-toko";
import { pesertaEvent } from "./peserta-event";
import { produkBervariasi } from "./produk-bervariasi";
import { programCicilan } from "./program-cicilan";
import { programSinergi } from "./program-sinergi";
import { sejarahKetua } from "./sejarah-ketua";

export const pengurus: Kelompok[] = [
  {
    id: "mulai-pengurus", judul: "Mulai",
    panduan: [
      mulaiDariMana,
      masukDashboardPertamaKali,
      mengenalDashboard,
      hakAksesPengurus,
    ],
  },
  {
    id: "anggota-pengurus", judul: "Anggota",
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
    id: "kepengurusan", judul: "Pengurus",
    panduan: [
      membuatPeriodeKepengurusan,
      mengaturDivisi,
      menambahPengurus,
      menambahStaf,
      mengakhiriAksesPengurus,
      sejarahKetua,
    ],
  },
  {
    id: "keuangan", judul: "Keuangan",
    panduan: [
      menyiapkanAkunKeuangan,
      memverifikasiPembayaran,
      membuatTagihan,
      mencatatPemasukan,
      mencatatPengeluaran,
      membuatJurnal,
      laporanKeuangan,
      membuatVoucher,
      programCicilan,
    ],
  },
  {
    id: "donasi", judul: "Donasi",
    panduan: [
      membuatCampaign,
      mencatatDonasi,
      menyalurkanDonasi,
    ],
  },
  {
    id: "event", judul: "Event",
    panduan: [
      membuatEvent,
      pesertaEvent,
      checkInEvent,
    ],
  },
  {
    id: "toko", judul: "Toko",
    panduan: [
      mengelolaProduk,
      produkBervariasi,
      mengelolaPesanan,
      mengirimPesanan,
      asalKirim,
      mengelolaProdusen,
      pencairanProdusen,
      pengaturanToko,
    ],
  },
];
