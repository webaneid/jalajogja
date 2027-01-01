import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { siapkanProdusen, terbitkanSyarat } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await siapkanProdusen(); await terbitkanSyarat();
    await buka("/portal-produsen");
    await b.teks("Persetujuan Syarat & Ketentuan Produsen").waitFor();
    await foto("1-baca-syarat");
    await b.nampak(page.getByRole("checkbox")).check();
    const ttd = b.tombol("Tanda Tangan Sekarang");
    await foto("2-tanda-tangan", { tandai: [ttd] });
    await ttd.click();
    await b.teks("URL Verifikasi").waitFor({ timeout: 20000 });
    await page.evaluate(() => { document.querySelectorAll("a[href*='/verify/']").forEach((a) => { a.textContent = "https://jalakarta.com/…/verify/contoh"; }); document.querySelectorAll<HTMLElement>("img[alt='QR verifikasi']").forEach((i) => { i.style.filter = "blur(4px)"; }); });
    await foto("3-bukti", { mulai: b.teks("Penandatangan") });
  },
};
export default alur;
