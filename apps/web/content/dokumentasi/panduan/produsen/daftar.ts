import type { Kelompok } from "../../tipe";
import { membuatVoucherSendiri } from "./membuat-voucher-sendiri";
import { memprosesPesanan } from "./memproses-pesanan";
import { menambahProduk } from "./menambah-produk";
import { menandatanganiSyarat } from "./menandatangani-syarat";
import { mengajukanDiri } from "./mengajukan-diri";
import { mengenalPortal } from "./mengenal-portal";
import { mengisiGudangDanKurir } from "./mengisi-gudang-dan-kurir";
import { saldoDanPencairan } from "./saldo-dan-pencairan";

export const produsen: Kelompok[] = [
  {
    id: "mulai-produsen", judul: "Mulai",
    panduan: [
      mengajukanDiri,
      menandatanganiSyarat,
      mengenalPortal,
      mengisiGudangDanKurir,
    ],
  },
  {
    id: "jualan-produsen", judul: "Berjualan",
    panduan: [
      menambahProduk,
      memprosesPesanan,
      membuatVoucherSendiri,
    ],
  },
  {
    id: "uang-produsen", judul: "Uang hasil penjualan",
    panduan: [
      saldoDanPencairan,
    ],
  },
];
