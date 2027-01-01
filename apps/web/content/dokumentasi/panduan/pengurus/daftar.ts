import type { Kelompok } from "../../tipe";
import { saatPengurusBerganti } from "./saat-pengurus-berganti";
import { asalKirim } from "./asal-kirim";
import { caraMenambahAnggota } from "./cara-menambah-anggota";
import { checkInEvent } from "./check-in-event";
import { domainSendiri } from "./domain-sendiri";
import { eksporAnggota } from "./ekspor-anggota";
import { emailOrganisasi } from "./email-organisasi";
import { evaluasiProgramKerja } from "./evaluasi-program-kerja";
import { hakAksesPengurus } from "./hak-akses-pengurus";
import { halamanDepanWebsite } from "./halaman-depan-website";
import { imporAnggotaExcel } from "./impor-anggota-excel";
import { jenisDanTemplateSurat } from "./jenis-dan-template-surat";
import { kategoriDanTagArtikel } from "./kategori-dan-tag-artikel";
import { kodeAktivasiAnggota } from "./kode-aktivasi-anggota";
import { kontakOrganisasi } from "./kontak-organisasi";
import { kontakSurat } from "./kontak-surat";
import { kurirOngkosKirim } from "./kurir-ongkos-kirim";
import { laporanKeuangan } from "./laporan-keuangan";
import { masukDashboardPertamaKali } from "./masuk-dashboard-pertama-kali";
import { membuatCampaign } from "./membuat-campaign";
import { membuatEvent } from "./membuat-event";
import { membuatHalaman } from "./membuat-halaman";
import { membuatJurnal } from "./membuat-jurnal";
import { membuatLaporanTahunan } from "./membuat-laporan-tahunan";
import { membuatNotaDinas } from "./membuat-nota-dinas";
import { membuatNotulen } from "./membuat-notulen";
import { membuatPengumuman } from "./membuat-pengumuman";
import { membuatPeriodeKepengurusan } from "./membuat-periode-kepengurusan";
import { membuatSuratKeluar } from "./membuat-surat-keluar";
import { membuatTagihan } from "./membuat-tagihan";
import { membuatVoucher } from "./membuat-voucher";
import { memintaTandaTanganSurat } from "./meminta-tanda-tangan-surat";
import { memverifikasiPembayaran } from "./memverifikasi-pembayaran";
import { menambahPengurus } from "./menambah-pengurus";
import { menambahStaf } from "./menambah-staf";
import { mencariMenyaringAnggota } from "./mencari-menyaring-anggota";
import { mencatatDonasi } from "./mencatat-donasi";
import { melaporkanProgramKerja } from "./melaporkan-program-kerja";
import { mengelolaMitra } from "./mengelola-mitra";
import { mencatatPemasukan } from "./mencatat-pemasukan";
import { mencatatPengeluaran } from "./mencatat-pengeluaran";
import { mencatatSuratMasuk } from "./mencatat-surat-masuk";
import { mendaftarkanOrganisasi } from "./mendaftarkan-organisasi";
import { mengakhiriAksesPengurus } from "./mengakhiri-akses-pengurus";
import { mengaturDivisi } from "./mengatur-divisi";
import { mengaturWhatsapp } from "./mengatur-whatsapp";
import { mengelolaAkunPublik } from "./mengelola-akun-publik";
import { mengelolaDokumen } from "./mengelola-dokumen";
import { mengelolaMedia } from "./mengelola-media";
import { mengelolaPesanan } from "./mengelola-pesanan";
import { mengelolaProduk } from "./mengelola-produk";
import { mengelolaProdusen } from "./mengelola-produsen";
import { mengenalDashboard } from "./mengenal-dashboard";
import { mengesahkanProgramKerja } from "./mengesahkan-program-kerja";
import { mengirimPesanan } from "./mengirim-pesanan";
import { mengisiLaporanTahunan } from "./mengisi-laporan-tahunan";
import { mengubahDataAnggota } from "./mengubah-data-anggota";
import { menuWebsite } from "./menu-website";
import { menulisArtikel } from "./menulis-artikel";
import { menyalurkanDonasi } from "./menyalurkan-donasi";
import { menyetujuiPendaftar } from "./menyetujui-pendaftar";
import { menyiapkanAkunKeuangan } from "./menyiapkan-akun-keuangan";
import { menyusunProgramKerja } from "./menyusun-program-kerja";
import { mulaiDariMana } from "./mulai-dari-mana";
import { notifikasiPelanggan } from "./notifikasi-pelanggan";
import { pelacakanWebsite } from "./pelacakan-website";
import { penanggungJawab } from "./penanggung-jawab";
import { pencairanProdusen } from "./pencairan-produsen";
import { pengaturanKeanggotaan } from "./pengaturan-keanggotaan";
import { pengaturanSurat } from "./pengaturan-surat";
import { pengaturanToko } from "./pengaturan-toko";
import { pesanWebsite } from "./pesan-website";
import { pesertaEvent } from "./peserta-event";
import { pindahDariWordpress } from "./pindah-dari-wordpress";
import { produkBervariasi } from "./produk-bervariasi";
import { profilOrganisasi } from "./profil-organisasi";
import { programCicilan } from "./program-cicilan";
import { programSinergi } from "./program-sinergi";
import { rekeningDanQris } from "./rekening-dan-qris";
import { sampulLaporanTahunan } from "./sampul-laporan-tahunan";
import { sejarahKetua } from "./sejarah-ketua";
import { seoWebsite } from "./seo-website";
import { sidebarArtikel } from "./sidebar-artikel";
import { suratLamaDanRekap } from "./surat-lama-dan-rekap";
import { suratMassal } from "./surat-massal";
import { syaratDanPrivasi } from "./syarat-dan-privasi";
import { tampilanWebsite } from "./tampilan-website";
import { tandaTanganLaporanTahunan } from "./tanda-tangan-laporan-tahunan";
import { tandaTanganNotulen } from "./tanda-tangan-notulen";
import { tandaTanganPenerima } from "./tanda-tangan-penerima";
import { warnaDanFont } from "./warna-dan-font";

export const pengurus: Kelompok[] = [
  {
    id: "mulai-pengurus", judul: "Mulai",
    panduan: [
      mendaftarkanOrganisasi,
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
      saatPengurusBerganti,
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
      mengelolaMitra,
      mengelolaProdusen,
      pencairanProdusen,
      pengaturanToko,
    ],
  },
  {
    id: "surat", judul: "Surat",
    panduan: [
      pengaturanSurat,
      jenisDanTemplateSurat,
      membuatSuratKeluar,
      memintaTandaTanganSurat,
      mencatatSuratMasuk,
      membuatNotaDinas,
      kontakSurat,
      suratMassal,
      tandaTanganPenerima,
      suratLamaDanRekap,
    ],
  },
  {
    id: "notulensi", judul: "Notulensi",
    panduan: [
      membuatNotulen,
      tandaTanganNotulen,
    ],
  },
  {
    id: "program-kerja", judul: "Program Kerja",
    panduan: [
      menyusunProgramKerja,
      mengesahkanProgramKerja,
      melaporkanProgramKerja,
      evaluasiProgramKerja,
    ],
  },
  {
    id: "laporan-tahunan", judul: "Laporan Tahunan",
    panduan: [
      membuatLaporanTahunan,
      mengisiLaporanTahunan,
      sampulLaporanTahunan,
      tandaTanganLaporanTahunan,
    ],
  },
  {
    id: "dokumen", judul: "Dokumen",
    panduan: [
      mengelolaDokumen,
    ],
  },
  {
    id: "website", judul: "Website",
    panduan: [
      menulisArtikel,
      kategoriDanTagArtikel,
      membuatHalaman,
      halamanDepanWebsite,
      syaratDanPrivasi,
      tampilanWebsite,
      menuWebsite,
      sidebarArtikel,
      seoWebsite,
      pelacakanWebsite,
      pesanWebsite,
      pindahDariWordpress,
    ],
  },
  {
    id: "komunikasi", judul: "Pengumuman, Media, dan Akun",
    panduan: [
      membuatPengumuman,
      mengelolaMedia,
      mengelolaAkunPublik,
    ],
  },
  {
    id: "pengaturan", judul: "Pengaturan",
    panduan: [
      profilOrganisasi,
      kontakOrganisasi,
      warnaDanFont,
      rekeningDanQris,
      emailOrganisasi,
      notifikasiPelanggan,
      mengaturWhatsapp,
      penanggungJawab,
      kurirOngkosKirim,
      domainSendiri,
    ],
  },
];
