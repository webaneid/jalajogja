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
    console.log("EKSPOR:", berkas.suggestedFilename(), buku.SheetNames, XLSX.utils.sheet_to_json(buku.Sheets[buku.SheetNames[0]!]!, { header: 1 }).length, JSON.stringify(XLSX.utils.sheet_to_json(buku.Sheets[buku.SheetNames[0]!]!, { header: 1 })[1]), await setuju.innerText());
  },
};
export default alur;
