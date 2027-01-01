import { createTenantDb } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { buatTagihan, isiKeranjang } from "./berbelanja";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await isiKeranjang(page, bukaPublik);
    await buatTagihan(page);
    await bukaPublik("/akun/transaksi");
    await page.waitForTimeout(1000);
    await foto("1-belum-dibayar");
    // Pengurus sudah mengonfirmasi dan mengirim
    const { db, schema } = createTenantDb("forum-contoh");
    await db.update(schema.invoices).set({ status: "paid", paidAmount: "80000", shippingStatus: "shipped" } as never);
    await db.update(schema.invoiceShippingLines).set({ status: "shipped", shippedAt: new Date(), deliveryMethod: "courier", courier: "jne", service: "REG", etd: "1-2 hari", trackingNumber: "CONTOH0012345" } as never).catch((e: Error) => console.log("KIRIM:", e.message.slice(0, 120)));
    await bukaPublik("/akun/transaksi");
    await page.waitForTimeout(1000);
    await foto("2-dikirim", { tandai: [b.tombol(/Konfirmasi Sudah Diterima/, false)] });
    await b.tombol(/Konfirmasi Sudah Diterima/, false).click();
    await page.waitForTimeout(2000);
    await foto("3-diterima");
  },
};
export default alur;
