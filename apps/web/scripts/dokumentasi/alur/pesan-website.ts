import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { createTenantDb } from "@jalajogja/db";
import { emailPengurus, SLUG } from "../organisasi-contoh";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, hp, password, buka, bukaPublik, foto }) {
    const b = bantu(page);
    const { db, schema } = createTenantDb(SLUG);
    await db.insert(schema.pages).values({ slug: "kontak", title: "Kontak", template: "contact", status: "published", publishedAt: new Date() });
    await page.context().clearCookies();
    await bukaPublik("/kontak");
    await page.getByPlaceholder("Nama lengkap").fill("Rahmat Santoso");
    await page.getByPlaceholder("email@...").fill("rahmat@contoh.test");
    await page.getByPlaceholder("Tulis pesan Anda...").fill("Assalamualaikum. Apakah kelas usaha terbuka untuk umum?");
    const kirim = b.nampak(page.getByRole("button", { name: /Kirim/ }));
    await foto("1-halaman-kontak", { tandai: [kirim] });
    await kirim.click();
    await b.teks(/terkirim|terima kasih/i).waitFor();
    await page.goto("http://localhost:6230/app/login");
    await page.evaluate(async (d) => { await fetch("/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }); }, { email: emailPengurus("divisi"), password });
    await buka("/website/pesan");
    await foto("2-pesan-masuk");
  },
};
export default alur;
