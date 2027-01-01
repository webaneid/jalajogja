import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { isiPencairan } from "../produsen-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, buka, foto }) {
    const b = bantu(page), id = await isiPencairan();
    await buka("/toko/pencairan");
    await foto("1-daftar-pencairan");
    await buka(`/toko/pencairan/${id}`);
    await foto("2-periksa-rincian");
    await foto("3-setujui", { mulai: b.teks("Tinjau pengajuan"), tandai: [b.tombol("Setujui pengajuan")] });
    await b.tombol("Setujui pengajuan").click();
    await b.teks("Rekening tenant yang dipakai mentransfer").waitFor();
    await b.unggahMedia("Unggah / pilih bukti transfer", await fotoContoh("Bukti Transfer", "#334155", 600, 800));
    await foto("4-catat-transfer", { mulai: b.nampak(page.getByRole("heading", { name: "Catat transfer" })), tandai: [b.tombol("Catat transfer & selesaikan")] });
    await b.tombol("Catat transfer & selesaikan").click();
    await b.tombol("Catat transfer & selesaikan").waitFor({ state: "hidden" });
    await buka(`/toko/pencairan/${id}`);
    await foto("5-selesai");
    await buka("/toko/pencairan/pengiriman");
    await foto("6-tahan-atau-refund", { mulai: b.teks("Hutang produsen") });
  },
};
export default alur;
