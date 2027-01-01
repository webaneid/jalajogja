import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { createTenantDb } from "@jalajogja/db";
import { SLUG } from "../organisasi-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    const { db, schema } = createTenantDb(SLUG);
    await db.delete(schema.annualReports);
    await buka("/laporan");
    await foto("1-buat-laporan", { tandai: [b.tombol("Buat Laporan")] });
    await b.tombol("Buat Laporan").click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Tahun pelaporan").fill("2026");
    await foto("2-tahun-dan-periode", { tandai: [d.getByRole("button", { name: "Buat", exact: true })] });
    await d.getByRole("button", { name: "Buat", exact: true }).click();
    await page.waitForURL(/laporan\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await foto("3-halaman-laporan");
    await b.nampak(page.locator("summary")).click();
    await foto("4-belum-lengkap", { mulai: b.nampak(page.locator("summary")) });
  },
};
export default alur;
