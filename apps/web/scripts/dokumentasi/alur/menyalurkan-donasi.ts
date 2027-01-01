import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/donasi/campaign");
    const campaign = await page.getByRole("link", { name: "Edit" }).or(page.locator("a[href*='/donasi/campaign/']")).evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).pathname).filter((p) => p.endsWith("/edit")));
    await buka("/finance/pengeluaran/new");
    await b.tombol("Penyaluran Donasi").click();
    await b.pilih(/Pilih campaign/, "Beasiswa Santri Berprestasi");
    await page.getByPlaceholder("0", { exact: true }).fill("200000");
    await page.getByPlaceholder("mis. Toko ATK Maju Bersama").fill("Pesantren Contoh Madani");
    await page.getByPlaceholder("Deskripsi pengeluaran ini (opsional)").fill("Beasiswa bulan Januari");
    await foto("1-penyaluran-donasi", { mulai: b.teks("Jenis Pengeluaran"), tandai: hp ? [b.tombol("Ajukan Pengeluaran")] : [b.tombol("Penyaluran Donasi"), b.tombol("Ajukan Pengeluaran")] });
    await b.tombol("Ajukan Pengeluaran").click();
    await page.waitForURL(/pengeluaran(\/[0-9a-f-]{36})?$/);
    await page.waitForLoadState("networkidle");
    if (page.url().endsWith("/pengeluaran")) { await b.tautan(/620-DIS/).click(); await page.waitForURL(/pengeluaran\/[0-9a-f-]{36}$/); }
    const mulai = hp ? { mulai: b.teks("Tindakan") } : {};
    await b.tombol("Setujui").waitFor();
    await b.tombol("Setujui").click();
    await b.tombol("Tandai Sudah Dibayar").waitFor();
    await foto("2-tandai-dibayar", { ...mulai, tandai: [b.tombol("Tandai Sudah Dibayar")] });
    await b.tombol("Tandai Sudah Dibayar").click();
    await b.teks("Jurnal Akuntansi").waitFor();
    for (const p of campaign) { await page.goto(new URL(p.replace(/\/edit$/, ""), page.url()).href); if (await page.getByText("Beasiswa Santri Berprestasi").count()) break; }
    await b.teks("Sisa Titipan").waitFor();
    await foto("3-ringkasan-campaign");
  },
};
export default alur;
