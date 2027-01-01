import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/members");
    await page.getByPlaceholder("Cari nama").fill("salsa");
    await foto("1-kotak-cari", { tandai: [page.getByPlaceholder("Cari nama"), b.tombol("Cari")] });
    await b.tombol("Cari").click();
    await page.waitForURL(/q=salsa/);
    await b.tautan("Reset").waitFor();
    await foto("2-hasil-cari", { tandai: [b.tautan("Reset")] });
    await b.tautan("Reset").click();
    await page.waitForURL(/members$/);
    await b.tautan("Pending Claim").click();
    await page.waitForURL(/status=/);
    await page.waitForLoadState("networkidle");
    await foto("3-saring-status", { tandai: [b.tautan("Pending Claim")] });
    await b.nampak(page.locator("tbody, main ul").getByText("Ahmad Zulkifli")).click();
    await page.getByRole("heading", { level: 1, name: "Ahmad Zulkifli" }).waitFor();
    await foto("4-detail-anggota");
  },
};
export default alur;
