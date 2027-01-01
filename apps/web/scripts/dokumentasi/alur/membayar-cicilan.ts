import { eq } from "drizzle-orm";
import { createTenantDb, settleInstallmentSchedules } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { SLUG } from "../organisasi-contoh";
import { buatPesanan, lanjutkanNomor } from "../transaksi-contoh";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    const { db, schema: s } = createTenantDb(SLUG);
    const id = await buatPesanan({ nomor: 1, nama: "Umar Hidayat", hp: "+6281200000012", email: "umar.hidayat@contoh.test", jenis: "ticket", bayar: "pending" });
    await lanjutkanNomor(1);
    const [tiket] = await db.select({ id: s.eventTickets.id }).from(s.eventTickets).where(eq(s.eventTickets.name, "Tiket Umum"));
    await db.insert(s.installmentPlans).values({ name: "Cicilan Silaturahmi Nasional", sourceType: "event", sourceId: tiket!.id, installmentCount: 3, intervalDays: 10, isActive: true, isPublished: true });
    await bukaPublik(`/invoice/${id}`);
    const ubah = b.tombol("Ubah jadi Cicilan");
    await foto("1-pilihan-cicilan", { mulai: b.teks(/Tersedia Cicilan/), tandai: [ubah] });
    await ubah.click();
    const ya = page.getByRole("alertdialog").getByRole("button", { name: "Ya, Ubah jadi Cicilan" });
    await foto("2-setuju", { tandai: [ya] });
    await ya.click();
    await b.teks("Jadwal Cicilan").waitFor({ timeout: 20000 });
    await page.waitForTimeout(1200);
    await foto("3-jadwal", { mulai: b.teks("Jadwal Cicilan") });
    await b.nampak(page.locator("button").filter({ hasText: /Konfirmasi Pembayaran/ })).click();
    await page.waitForTimeout(600);
    await page.locator("input[type=file]").last().setInputFiles(await fotoContoh("Bukti Transfer Contoh", "#334155", 800, 1000));
    await b.nampak(page.getByPlaceholder("BCA, BRI...")).fill("Bank Contoh");
    await b.nampak(page.locator("input[type=date]")).fill(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
    await page.waitForTimeout(800);
    await foto("4-konfirmasi");
    await page.getByRole("button", { name: "Kirim Konfirmasi", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button").last().click();
    await b.teks("Pembayaran Anda Sedang Diverifikasi").waitFor({ timeout: 20000 });
    // Setelah bendahara memverifikasi termin pertama
    const [t1] = await db.select().from(s.installmentSchedules).where(eq(s.installmentSchedules.invoiceId, id)).orderBy(s.installmentSchedules.termNumber);
    await db.transaction((tx) => settleInstallmentSchedules(tx, createTenantDb(SLUG).schema, id, Number(t1!.amount), null));
    await db.update(s.invoices).set({ status: "partial", paidAmount: t1!.amount }).where(eq(s.invoices.id, id));
    await page.reload(); await page.waitForLoadState("networkidle");
    await foto("5-termin-lunas", { mulai: b.teks("Jadwal Cicilan") });
  },
};
export default alur;
