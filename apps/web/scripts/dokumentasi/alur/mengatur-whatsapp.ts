import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { SLUG } from "../organisasi-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    await fetch("http://127.0.0.1:6231/lepas");
    const { db, schema } = createTenantDb(SLUG);
    await db.delete(schema.settings).where(eq(schema.settings.key, "whatsapp_config"));
    await buka("/settings/notifications");
    const judul = b.teks(/WhatsApp Gateway|Gateway WhatsApp/);
    await foto("1-aktifkan", { mulai: judul });
    await b.nampak(page.getByRole("button", { name: /^Aktifkan/ })).click(); await b.sepi();
    const scan = b.nampak(page.getByRole("button", { name: /Scan QR/ }));
    await foto("2-scan-qr", { mulai: judul, tandai: [scan] });
    await scan.click();
    await page.getByAltText("QR Code WhatsApp").waitFor({ timeout: 15000 });
    await foto("3-kode-qr");
    await fetch("http://127.0.0.1:6231/tautkan");
    await b.nampak(page.getByRole("button", { name: /Putuskan/ })).waitFor({ timeout: 20000 }); await b.sepi();
    await foto("4-terhubung", { mulai: judul });
    const edit = b.tombol("Edit Teks");
    await foto("5-pilih-notifikasi", { mulai: b.teks(/^Invoice baru dibuat$/), tandai: [edit] });
    await fetch("http://127.0.0.1:6231/lepas");
  },
};
export default alur;
