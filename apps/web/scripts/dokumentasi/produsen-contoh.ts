// Mitra, produsen, dan pencairan rekaan untuk gambar sisi pengurus. Memakai fungsi aplikasi sendiri.
import { eq } from "drizzle-orm";
import { completeProducerShipment, createTenantDb, db, memberBusinesses, members, requestPayout, setProducerBankAccount, tenants, upsertSettings } from "@jalajogja/db";
import { ensurePrivateBucket, uploadPrivate } from "@/lib/minio";
import { attachFile, getOrCreateDraft, saveDraftFields, submitApplication, type Applicant } from "@/lib/producer-application.server";
import { parseDraftInput } from "@/lib/producer-application";
import { SLUG } from "./organisasi-contoh";
import { gambar } from "./konten-contoh";
import sharp from "sharp";

const usaha = async (nama: string) => (await db.select({ id: memberBusinesses.id, memberId: memberBusinesses.memberId }).from(memberBusinesses).where(eq(memberBusinesses.name, nama)))[0]!;

export async function ajukanMitra(nama = "Dapur Aisyah") {
  const { db: tdb, schema: s } = createTenantDb(SLUG), u = await usaha(nama);
  await tdb.insert(s.mitraApplications).values({ memberId: u.memberId, businessId: u.id, motivation: "Ingin menjual paket katering untuk acara anggota.", rajaongkirCityId: 31517, rajaongkirCityName: "SLEMAN, DI YOGYAKARTA" });
}

/** Ahmad Zulkifli mengajukan Konveksi Amanah menjadi produsen. */
export async function ajukanProdusen() {
  const tc = createTenantDb(SLUG), u = await usaha("Konveksi Amanah");
  await upsertSettings(tc, "toko", { producer_application_enabled: true });
  const [t] = await db.select().from(tenants).where(eq(tenants.slug, SLUG));
  const [m] = await db.select({ id: members.id, name: members.name }).from(members).where(eq(members.id, u.memberId));
  const a: Applicant = { member: m!, tenant: { id: t!.id, slug: SLUG, name: t!.name, tenantType: t!.tenantType }, userId: "contoh", email: "ahmad.zulkifli@contoh.test", tenantClient: tc, enabled: true, hasProducer: false };
  const pasti = <T extends { ok: boolean }>(r: T) => { if (!r.ok) throw new Error(JSON.stringify(r)); return r as Extract<T, { ok: true }>; };
  await ensurePrivateBucket(SLUG);
  const draf = pasti(await getOrCreateDraft(a));
  const isi = pasti(parseDraftInput({ sourceType: "usaha", sourceId: u.id, brandName: "Amanah Apparel", productCategories: "Kaus, jaket, seragam", description: "Memproduksi kaus dan jaket sendiri sejak 2015 dengan delapan penjahit.", ownProductDeclared: true,
    offeredSharePercent: "10", opsName: "Ahmad Zulkifli", opsWhatsapp: "+6281200000900", teamSize: 8, processDays: 2, originRegencyId: 3502, links: [], samples: [{ name: "Kaus Santri", estPriceUmum: 95000, estPriceAnggota: 85000 }] }));
  const simpan = pasti(await saveDraftFields(a, isi.value));
  const g = await gambar(SLUG, "kaus-santri", "kaus", "#9333ea");
  const webp = await sharp(Buffer.from(await (await fetch(g.url)).arrayBuffer())).webp().toBuffer();
  const id = crypto.randomUUID(), key = `pengajuan-produsen/${draf.app.id}/${id}.webp`;
  await uploadPrivate(SLUG, key, webp, "image/webp");
  pasti(await attachFile(a, draf.app.id, { slot: "sample", sampleId: simpan.view.samples[0]!.id, file: { id, key, mime: "image/webp" } }));
  pasti(await submitApplication(a));
  return draf.app.id;
}

/** Produsen "Madu Lestari" dengan dua pengiriman selesai, satu pengajuan pencairan, dan satu pengiriman baru. */
export async function isiPencairan() {
  const tc = createTenantDb(SLUG), { db: tdb, schema: s } = tc;
  const [p] = await tdb.insert(s.producers).values({ type: "custom", customName: "Madu Lestari", customWhatsapp: "+6281200000903", customAddressDetail: "Jl. Contoh No. 7, Ponorogo", revenueSharePercent: "10" }).returning({ id: s.producers.id });
  const kirim = async (n: number, nama: string, harga: number) => {
    const [inv] = await tdb.insert(s.invoices).values({ invoiceNumber: `620-INV-202612-0009${n}`, sourceType: "cart", customerName: nama, customerPhone: "+6281200000012", subtotal: `${harga}`, shippingTotal: "12000", total: `${harga + 12000}`, paidAmount: `${harga + 12000}`, status: "paid" }).returning({ id: s.invoices.id });
    await tdb.insert(s.invoiceItems).values({ invoiceId: inv!.id, itemType: "product", name: "Madu Randu 1 kg", unitPrice: `${harga}`, quantity: 1, total: `${harga}`, producerId: p!.id, producerSharePercent: "10", discountAmount: "0" });
    const [baris] = await tdb.insert(s.invoiceShippingLines).values({ invoiceId: inv!.id, sellerType: "tenant", producerId: p!.id, sellerName: "Madu Lestari", courier: "jne", service: "REG", cost: "12000", status: "shipped", trackingNumber: `CONTOH00${n}`, shippedAt: new Date() }).returning({ id: s.invoiceShippingLines.id });
    const r = await completeProducerShipment(tc, baris!.id, "buyer");
    if (!r.ok) throw new Error(r.reason);
  };
  await kirim(1, "Umar Hidayat", 180000); await kirim(2, "Khadijah Amalia", 150000);
  const bank = await setProducerBankAccount(tc, p!.id, { bankCode: "bsi", accountNumber: "1234567890", holder: "Madu Lestari" }, new Date(Date.now() - 2 * 86_400_000));
  if (!bank.ok) throw new Error(bank.error);
  const r = await requestPayout(tc, p!.id);
  if (!r.ok) throw new Error(r.error);
  await kirim(3, "Yusuf Ramadhan", 120000);
  return r.payoutId;
}
