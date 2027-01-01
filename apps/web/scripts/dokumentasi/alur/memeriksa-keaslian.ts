import type { Alur } from "../ambil-gambar";
import { suratContoh } from "../surat-contoh";

const alur: Alur = {
  async jalan({ page, bukaPublik, foto }) {
    const { hash } = await suratContoh();
    await bukaPublik(`/verify/${hash}`);
    await page.waitForTimeout(1000);
    await foto("1-asli");
    await bukaPublik(`/verify/${"0".repeat(64)}`);
    await foto("2-tidak-dikenal");
  },
};
export default alur;
