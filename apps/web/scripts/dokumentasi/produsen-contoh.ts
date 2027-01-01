// Mitra, produsen, dan pencairan rekaan untuk gambar sisi pengurus. Memakai fungsi aplikasi sendiri.
import { eq } from "drizzle-orm";
import { completeProducerShipment, createTenantDb, db, memberBusinesses, members, producerLogins, requestPayout, setProducerBankAccount, tenants, upsertSettings } from "@jalajogja/db";
import { ensurePrivateBucket, uploadPrivate } from "@/lib/minio";
import { attachFile, getOrCreateDraft, saveDraftFields, submitApplication, type Applicant } from "@/lib/producer-application.server";
import { parseDraftInput } from "@/lib/producer-application";
import { SLUG } from "./organisasi-contoh";
import { gambar } from "./konten-contoh";
import sharp from "sharp";

const usaha = async (nama: string) => (await db.select({ id: memberBusinesses.id, memberId: memberBusinesses.memberId }).from(memberBusinesses).where(eq(memberBusinesses.name, nama)))[0]!;

export async function ajukanMitra(nama = "Dapur Aisyah") {
  const { db: tdb, schema: s } = createTenantDb(SLUG), u = await usaha(nama);
  await tdb.insert(s.mitraApplications).values({ memberId: u.memberId, businessId: u.id, motivation: nama === "Dapur Aisyah" ? "Ingin menjual paket katering untuk acara anggota." : "Ingin menjual seragam dan jaket.", rajaongkirCityId: 31517, rajaongkirCityName: "SLEMAN, DI YOGYAKARTA" });
}

/** Ahmad Zulkifli mengajukan Konveksi Amanah menjadi produsen. */
export async function ajukanProdusen() {
  const tc = createTenantDb(SLUG), u = await usaha("Konveksi Amanah");
  await upsertSettings(tc, "toko", { producer_applications_enabled: true });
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

const teks = (...p: string[]) => JSON.stringify({ type: "doc", content: p.map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) });

/** Ahmad Zulkifli sudah menjadi produsen "Konveksi Amanah" dan bisa membuka portalnya. */
export async function siapkanProdusen() {
  const { db: tdb, schema: s } = createTenantDb(SLUG), u = await usaha("Konveksi Amanah");
  const [t] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, SLUG));
  const [m] = await db.select({ akun: members.betterAuthUserId }).from(members).where(eq(members.id, u.memberId));
  const [p] = await tdb.insert(s.producers).values({ type: "member", sourceType: "usaha", sourceId: u.id, memberId: u.memberId, nameCache: "Konveksi Amanah", brandName: "Amanah Apparel", productLimit: 3, revenueSharePercent: "10" }).returning({ id: s.producers.id });
  await db.insert(producerLogins).values({ userId: m!.akun!, tenantId: t!.id, producerId: p!.id });
  return p!.id;
}

export async function terbitkanSyarat() {
  const { db: tdb, schema: s } = createTenantDb(SLUG);
  await tdb.insert(s.producerTerms).values({ version: 1, title: "Syarat dan Ketentuan Produsen", status: "published", publishedAt: new Date(),
    body: teks("1. Produk adalah buatan sendiri dan sesuai dengan gambar.", "2. Pesanan diproses paling lama 2 hari kerja.", "3. Bagi hasil untuk forum mengikuti kesepakatan.", "4. Barang rusak karena kesalahan produsen diganti oleh produsen.") });
}

/** Produk "Jaket Angkatan" milik produsen, siap dijual. */
export async function produkProdusen(producerId: string) {
  const { db: tdb, schema: s } = createTenantDb(SLUG);
  const g = await gambar(SLUG, "jaket", "kaus", "#1e3a8a");
  const [p] = await tdb.insert(s.products).values({ slug: "jaket-angkatan", name: "Jaket Angkatan", description: teks("Jaket bordir nama angkatan."), price: "202500", publicPrice: "225000", memberPrice: "210000", stock: 30, weightGram: 600, status: "active", producerId,
    images: [{ id: "jaket", url: g.url, variants: null, alt: "Jaket Angkatan", order: 0 }] }).returning({ id: s.products.id });
  return p!.id;
}

/** Pesanan lunas untuk produsen. `selesai` = sudah dikirim dan dikonfirmasi pembeli, jadi dananya bisa dicairkan. */
export async function pesananProdusen(producerId: string, productId: string, daftar: { nama: string; jumlah?: number; selesai?: boolean }[]) {
  const tc = createTenantDb(SLUG), { db: tdb, schema: s } = tc;
  for (const [i, d] of daftar.entries()) {
    const n = d.jumlah ?? 1, harga = 225000 * n, waktu = new Date(Date.now() - (daftar.length - i) * 86_400_000);
    const [inv] = await tdb.insert(s.invoices).values({ invoiceNumber: `620-INV-202612-0008${i + 1}`, sourceType: "cart", customerName: d.nama, customerPhone: `+62812000008${10 + i}`, subtotal: `${harga}`, shippingTotal: "14000", total: `${harga + 14000}`, paidAmount: `${harga + 14000}`, status: "paid", createdAt: waktu,
      shippingAddress: "Jl. Contoh No. 12, RT 01 RW 02", shippingCityId: 31591, shippingCityName: "CONDONG CATUR, DEPOK, SLEMAN, DI YOGYAKARTA, 55283", shippingRecipientName: d.nama, shippingRecipientPhone: `+62812000008${10 + i}` }).returning({ id: s.invoices.id });
    await tdb.insert(s.invoiceItems).values({ invoiceId: inv!.id, itemType: "product", itemId: productId, name: "Jaket Angkatan", unitPrice: "225000", quantity: n, total: `${harga}`, producerId, producerSharePercent: "10", discountAmount: "0" });
    const [baris] = await tdb.insert(s.invoiceShippingLines).values({ invoiceId: inv!.id, sellerType: "tenant", producerId, sellerName: "Konveksi Amanah", originCityId: 31517, originCityName: "SLEMAN, DI YOGYAKARTA", courier: "jne", service: "REG", serviceDesc: "Reguler", etd: "1-2 hari", weightGram: 600 * n, cost: "14000",
      ...(d.selesai ? { status: "shipped" as const, trackingNumber: `CONTOH0080${i}`, shippedAt: waktu } : { status: "pending" as const }) }).returning({ id: s.invoiceShippingLines.id });
    if (d.selesai) { const r = await completeProducerShipment(tc, baris!.id, "buyer"); if (!r.ok) throw new Error(r.reason); }
  }
}

export async function rekeningProdusen(producerId: string) {
  const r = await setProducerBankAccount(createTenantDb(SLUG), producerId, { bankCode: "bsi", accountNumber: "1234567890", holder: "Ahmad Zulkifli" }, new Date(Date.now() - 2 * 86_400_000));
  if (!r.ok) throw new Error(r.error);
}

export async function bukaPendaftaranProdusen() { await upsertSettings(createTenantDb(SLUG), "toko", { producer_applications_enabled: true }); }
