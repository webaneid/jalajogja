import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { program } = await isiKerja();
    await buka("/program-kerja");
    await foto("1-daftar-program", { tandai: [b.teks(/^Diajukan$/)] });
    await buka(`/program-kerja/${program[1]}`);
    await foto("2-periksa-dan-sahkan", { tandai: [b.tombol("Sahkan")] });
    await b.tombol("Sahkan").click();
    await b.teks("Program sudah disahkan").waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("3-disahkan");
    await foto("4-riwayat", { mulai: b.nampak(page.getByRole("heading", { name: "Riwayat" })) });
  },
};
export default alur;
