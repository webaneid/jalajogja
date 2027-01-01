import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { arahkanKameraKe } from "../kamera";
import { SLUG } from "../organisasi-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const tagihan = await isiTransaksi();
    const { db, schema } = createTenantDb(SLUG), reg = schema.eventRegistrations;
    await db.update(reg).set({ status: "confirmed" }).where(eq(reg.attendeeName, "Rina Kartika"));
    await db.update(schema.invoices).set({ status: "paid", paidAmount: schema.invoices.total }).where(eq(schema.invoices.id, tagihan[5]!));
    await db.update(schema.payments).set({ status: "paid" }).where(eq(schema.payments.sourceId, tagihan[5]!));
    await arahkanKameraKe((await db.select({ t: reg.checkinToken }).from(reg).where(eq(reg.attendeeName, "Rina Kartika")))[0]!.t);
    await buka("/event/acara");
    await b.tautan("Silaturahmi Nasional").click();
    await page.waitForURL(/acara\/[0-9a-f-]{36}/);
    await page.goto(page.url().replace(/\/edit$/, ""));
    await foto("1-tombol-check-in", { tandai: [b.tautan("Check-in")] });
    await b.tautan("Check-in").click();
    await page.waitForURL(/checkin/);
    await page.getByPlaceholder("Cari nama, nomor pendaftaran, HP...").fill("Khadijah");
    await foto("2-cari-manual", { tandai: [b.tombol("Check-in")] });
    await b.tombol("Check-in").click();
    await page.waitForTimeout(1200);
    await foto("3-hadir");
    await b.tombol("Scan QR").click();
    await foto("4-scan-qr", { tandai: [b.tombol("Aktifkan Kamera")] });
    await b.tombol("Aktifkan Kamera").click();
    await b.teks(/Selamat datang, Rina Kartika/).waitFor();
    await page.addStyleTag({ content: "video{filter:blur(9px)}" }); // kode tiket tidak boleh terbaca di gambar
    await foto("5-hasil-scan");
  },
};
export default alur;
