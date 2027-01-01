import * as XLSX from "xlsx";
import { readFile } from "node:fs/promises";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/members");
    await foto("1-export", { tandai: [b.tautan("Export")] });
    await b.tautan("Export").click();
    await page.getByRole("heading", { name: "Export Anggota" }).waitFor();
    await foto("2-pilih-kolom");
    const setuju = page.locator("label").filter({ hasText: "Export ini dicatat" });
    await setuju.locator("input").check();
    const unduh = page.getByRole("button", { name: /^Unduh XLSX/ });
    await foto("3-setuju-unduh", { tandai: [setuju, unduh] });
    const [berkas] = await Promise.all([page.waitForEvent("download"), unduh.click()]);
    const buku = XLSX.read(await readFile(await berkas.path()));
  },
};
export default alur;
