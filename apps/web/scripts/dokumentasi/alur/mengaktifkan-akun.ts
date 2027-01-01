import { eq } from "drizzle-orm";
import { db, members } from "@jalajogja/db";
import { issueActivationCode } from "@/lib/activation-code.server";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    const [m] = await db.select({ id: members.id }).from(members).where(eq(members.stambukNumber, "99009"));
    const { code, linkId } = await issueActivationCode(m!.id, "contoh");
    await bukaPublik(`/aktivasi?k=${linkId}`);
    const isi = page.locator("form input");
    await isi.nth(0).fill("ABCD-EFGH");
    for (const i of [0, 1]) await page.locator("form input[type=password]").nth(i).fill("rahasia-contoh-1");
    await foto("1-isi-kode", { tandai: [b.tombol("Simpan password")] });
    await isi.nth(0).fill(code);
    await b.tombol("Simpan password").click();
    await page.getByText("Password sudah tersimpan").waitFor();
    await foto("2-berhasil", { tandai: [page.locator("main").last().getByRole("link", { name: "Masuk" })] });
  },
};
export default alur;
