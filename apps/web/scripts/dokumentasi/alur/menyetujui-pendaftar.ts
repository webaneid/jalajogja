import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/members/pending");
    await foto("1-anggota-pending", { tandai: [b.tautan(/^Anggota Pending/)] });
    await b.nampak(page.locator("tbody, main ul").getByText("Laila Nurhayati")).click();
    await page.getByRole("heading", { level: 1, name: "Laila Nurhayati" }).waitFor();
    await foto("2-periksa-data", { tandai: [b.tombol("Setujui"), b.tombol("Tolak")] });
    await b.tombol("Setujui").click();
    await b.tombol("Ya").waitFor();
    await foto("3-konfirmasi", { tandai: [b.tombol("Ya")] });
    await b.tombol("Ya").click();
    await b.tombol("Tangguhkan").waitFor();
    await page.getByText("2027.").or(page.getByText(/\d{4}\.\d{5}/)).first().waitFor();
    await foto("4-hasil");
    await buka("/members/pending");
    await b.nampak(page.locator("tbody tr, main li").filter({ hasText: "Ilham Pratama" })).getByRole("button", { name: "Tolak" }).click();
    await b.tombol("Ya").click();
    await b.tombol("Setujui Kembali").waitFor();
    console.log("DITOLAK:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-300));
    await foto("5-ditolak", { tandai: [b.tombol("Setujui Kembali")] });
  },
};
export default alur;
