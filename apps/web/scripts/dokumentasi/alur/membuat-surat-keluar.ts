import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { SLUG } from "../organisasi-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/keluar");
    await foto("1-surat-baru", { tandai: [b.tautan("Surat Baru")] });
    await b.tautan("Surat Baru").click();
    await page.waitForURL(/keluar\/new$/);
    await page.waitForLoadState("networkidle");
    const pilihan = (label: string) => b.nampak(page.locator("div").filter({ has: page.locator("> label").filter({ hasText: label }) }).last().locator("select"));
    await pilihan("Jenis Surat").selectOption({ label: "Surat Undangan" });
    await pilihan("Yang Mengeluarkan").selectOption({ index: 1 });
    await pilihan("Template Isi Surat").selectOption({ label: "Undangan Rapat" });
    await foto("2-jenis-dan-template");
    await b.tombol("Generate").click();
    await page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value.includes("/UND/")));
    await page.getByPlaceholder("Ketik nama penerima / instansi...").fill("Yayasan");
    await page.getByRole("button", { name: /Yayasan Contoh Madani/ }).waitFor();
    await foto("3-nomor-dan-penerima", { mulai: b.teks("Nomor Surat"), tandai: [b.tombol("Generate")] });
    await page.getByRole("button", { name: /Yayasan Contoh Madani/ }).first().dispatchEvent("mousedown");
    await page.waitForTimeout(1500);
    await foto("4-isi-surat", { mulai: b.teks(/^Isi Surat$/) });
    await page.getByPlaceholder("mis. 1 (satu) berkas, — (jika tidak ada)").fill("1 (satu) berkas");
    await pilihan("Layout:").selectOption({ label: "1 TTD — Kanan" });
    await b.tombol(/Pilih pengurus|Assign/, false).click();
    await page.getByPlaceholder("Cari pengurus...").fill("Abdullah");
    await b.tombol(/Abdullah Hakim/, false).click();
    await foto("6-lampiran", { mulai: b.teks("Nomor Surat") });
    await foto("7-penandatangan", { mulai: b.teks(/^Tanda Tangan$/) });
    await foto("5-simpan-draft", { mulai: b.nampak(page.getByRole("heading", { name: "Surat Keluar Baru" })), tandai: [b.tombol("Simpan Draft"), b.tombol("Kirim Surat")] });
    await b.tombol("Simpan Draft").click();
    await page.waitForURL(/keluar\/[0-9a-f-]{36}\/edit$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    // Lampiran dan penanda tangan ikut tersimpan sejak simpan pertama
    const lampiran = await page.getByPlaceholder("mis. 1 (satu) berkas, — (jika tidak ada)").inputValue();
    if (lampiran !== "1 (satu) berkas") throw new Error("lampiran hilang");
    await b.teks(/Abdullah Hakim/).waitFor();
    await b.tautan("Detail Surat").click();
    await b.teks("Unduh PDF").waitFor();
    await page.locator("input[value*='/sign/']").evaluateAll((x) => x.forEach((el) => { (el as HTMLInputElement).value = "https://jalakarta.com/forum-contoh/sign/..."; }));
    await foto("8-halaman-surat", { tandai: [b.tombol(/Unduh PDF/, false)] });
    // Tanpa gambar: surat baru yang langsung dikirim atau diarsipkan harus tersimpan dengan status itu
    for (const [tombol, status] of [["Kirim Surat", "sent"], ["Arsipkan", "archived"]] as const) {
      await buka("/letters/keluar/new");
      await pilihan("Jenis Surat").selectOption({ label: "Surat Undangan" });
      await pilihan("Yang Mengeluarkan").selectOption({ index: 1 });
      await pilihan("Template Isi Surat").selectOption({ label: "Undangan Rapat" });
      await b.tombol("Generate").click();
      await page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value.includes("/UND/")));
      await b.tombol(tombol).click();
      await page.waitForURL(/keluar\/[0-9a-f-]{36}\/edit$/, { timeout: 20000 });
      const id = page.url().split("/").at(-2)!;
      const { db, schema } = createTenantDb(SLUG);
      const [s] = await db.select({ status: schema.letters.status }).from(schema.letters).where(eq(schema.letters.id, id));
      if (s?.status !== status) throw new Error(`${tombol}: status ${s?.status}`);
      if (status === "sent") { await b.tombol("Jadikan Draft").click(); await b.tombol("Kirim Surat").waitFor(); }
    }
  },
};
export default alur;
