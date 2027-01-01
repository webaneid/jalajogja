import type { Kelompok } from "../../tipe";
import { dataPribadiSaya } from "./data-pribadi-saya";
import { membayarCicilan } from "./membayar-cicilan";
import { alamatKirim } from "./alamat-kirim";
import { ambilSendiri } from "./ambil-sendiri";
import { berbelanja } from "./berbelanja";
import { berdonasi } from "./berdonasi";
import { bergabungKeForum } from "./bergabung-ke-forum";
import { berqurban } from "./berqurban";
import { daftarAkunUmum } from "./daftar-akun-umum";
import { daftarAnggotaIkpm } from "./daftar-anggota-ikpm";
import { direktoriAnggota } from "./direktori-anggota";
import { fotoSaya } from "./foto-saya";
import { ikutProgramSinergi } from "./ikut-program-sinergi";
import { konfirmasiPembayaran } from "./konfirmasi-pembayaran";
import { lupaPasswordAkun } from "./lupa-password-akun";
import { masukKeAkun } from "./masuk-ke-akun";
import { melengkapiDataDiri } from "./melengkapi-data-diri";
import { memakaiVoucher } from "./memakai-voucher";
import { memeriksaKeaslian } from "./memeriksa-keaslian";
import { mendaftarEvent } from "./mendaftar-event";
import { mengaktifkanAkun } from "./mengaktifkan-akun";
import { mengisiDataPesantren } from "./mengisi-data-pesantren";
import { mengisiDataProfesional } from "./mengisi-data-profesional";
import { mengisiDataUsaha } from "./mengisi-data-usaha";
import { menjadiMitra } from "./menjadi-mitra";
import { menyetujuiPerubahanData } from "./menyetujui-perubahan-data";
import { naikJadiAnggota } from "./naik-jadi-anggota";
import { pengumumanDanLonceng } from "./pengumuman-dan-lonceng";
import { riwayatTransaksi } from "./riwayat-transaksi";
import { sinergiAnggota } from "./sinergi-anggota";
import { tandaTanganLewatTautan } from "./tanda-tangan-lewat-tautan";
import { tiketSaya } from "./tiket-saya";

export const anggota: Kelompok[] = [
  {
    id: "akun", judul: "Akun",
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
    id: "data-saya", judul: "Data saya",
    panduan: [
      melengkapiDataDiri,
      mengisiDataUsaha,
      mengisiDataProfesional,
      mengisiDataPesantren,
      alamatKirim,
      fotoSaya,
      menyetujuiPerubahanData,
      dataPribadiSaya,
    ],
  },
  {
    id: "organisasi-saya", judul: "Organisasi dan jaringan",
    panduan: [
      bergabungKeForum,
      sinergiAnggota,
      ikutProgramSinergi,
      direktoriAnggota,
      pengumumanDanLonceng,
    ],
  },
  {
    id: "belanja-donasi", judul: "Belanja dan donasi",
    panduan: [
      berbelanja,
      ambilSendiri,
      memakaiVoucher,
      berdonasi,
      berqurban,
      konfirmasiPembayaran,
      membayarCicilan,
      riwayatTransaksi,
      menjadiMitra,
    ],
  },
  {
    id: "event", judul: "Event",
    panduan: [
      mendaftarEvent,
      tiketSaya,
    ],
  },
  {
    id: "tanda-tangan", judul: "Surat dan tanda tangan",
    panduan: [
      tandaTanganLewatTautan,
      memeriksaKeaslian,
    ],
  },
];
