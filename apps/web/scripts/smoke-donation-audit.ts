// Regresi audit modul Donasi (docs/audit-donasi-2026-12.md). Hanya untuk DB LOKAL.
//   SMOKE_I_KNOW=1 bun run --preload ./scripts/stub-server-only.ts scripts/smoke-donation-audit.ts
// @ts-ignore -- tipe "bun:test" tidak dipasang; skrip ini hanya dijalankan oleh Bun
import { mock } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";

if (process.env.SMOKE_I_KNOW !== "1" || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Tolak: hanya DB lokal dengan SMOKE_I_KNOW=1"); process.exit(1);
}
let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };

const jar = new Map<string, string>();
mock.module("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": "203.0.113.10" }),
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => { jar.set(n, v); }, delete: (n: string) => { jar.delete(n); },
  }),
}));
mock.module("@/lib/auth", () => ({ auth: { api: { getSession: async () => null } } }));
mock.module("@/lib/wa-notify", () => ({ notifyWa: async () => {}, waAppUrl: async () => "http://x", waRupiah: (n: number) => String(n) }));

const cart = await import("../app/(public)/[tenant]/cart/actions");
const slug = "forcreator";
const { db, schema } = createTenantDb(slug);
const tag = `uji-donasi-${Date.now()}`;
const made: string[] = [];
const invoiceIds: string[] = [];
async function campaign(o: Partial<typeof schema.campaigns.$inferInsert> = {}) {
  const [c] = await db.insert(schema.campaigns)
    .values({ title: tag, slug: `${tag}-${made.length}`, status: "active", campaignType: "donasi", ...o })
    .returning({ id: schema.campaigns.id });
  made.push(c.id);
  return c.id;
}
const add = (itemId: string | undefined, unitPrice: number, extra: Record<string, unknown> = {}) =>
  cart.addToCartAction(slug, { itemType: "donation", itemId, name: "KARANGAN KLIEN", unitPrice, ...extra });
const rows = async () => {
  const id = jar.get("cart_token") ?? [...jar.values()][0];
  const [c] = await db.select().from(schema.carts).where(eq(schema.carts.sessionToken, id!));
  return c ? db.select().from(schema.cartItems).where(eq(schema.cartItems.cartId, c.id)).orderBy(schema.cartItems.sortOrder) : [];
};

try {
  const open = await campaign();
  const draft = await campaign({ status: "draft" });
  const ended = await campaign({ endsAt: new Date(Date.now() - 86_400_000) });
  const soon = await campaign({ startsAt: new Date(Date.now() + 86_400_000) });
  const fixed = await campaign({ defaultAmount: "100000" });

  check("Rp 0 ditolak", !(await add(open, 0)).success);
  check("di bawah minimum ditolak", !(await add(open, 9999)).success);
  check("NaN ditolak", !(await add(open, NaN)).success);
  check("pecahan ditolak", !(await add(open, 10000.5)).success);
  check("draft ditolak", !(await add(draft, 50000)).success);
  check("lewat tanggal ditolak", !(await add(ended, 50000)).success);
  check("belum dibuka ditolak", !(await add(soon, 50000)).success);
  check("tanpa campaign ditolak", !(await add(undefined, 50000)).success);
  check("campaign karangan ditolak", !(await add("00000000-0000-0000-0000-000000000000", 50000)).success);
  check("nominal tetap dipaksakan", !(await add(fixed, 50000)).success);
  check("item custom ditolak", !(await cart.addToCartAction(slug, { itemType: "custom", name: "x", unitPrice: 0 })).success);

  check("donasi sah masuk", (await add(open, 100000, { quantity: 5 })).success);
  check("donasi kedua masuk", (await add(open, 10000, { notes: "Anonim" })).success);
  let r = await rows();
  check("tidak digabung", r.length === 2 && r.every((x) => x.quantity === 1));
  check("nama dari server", r.every((x) => x.name === tag));
  check("anonim tersimpan per baris", r[0]?.notes === null && r[1]?.notes === "Anonim");
  check("jumlah donasi tak bisa diubah", !(await cart.updateCartItemQtyAction(slug, r[0].id, 3)).success);

  // Qurban: harga dihitung server
  const q = await campaign({ campaignType: "qurban" });
  const [sapi] = await db.insert(schema.qurbanAnimals)
    .values({ campaignId: q, animalType: "sapi", price: "21000000", stock: 2, split: 7 }).returning({ id: schema.qurbanAnimals.id });
  check("qurban tanpa hewan ditolak", !(await add(q, 1000)).success);
  check("qurban hewan campaign lain ditolak", !(await add(q, 1000, { notes: `Atas nama: A; animalId: ${open}` })).success);
  check("qurban masuk", (await add(q, 1000, { notes: `Atas nama: Fulan; animalId: ${sapi.id}` })).success);
  r = await rows();
  check("qurban harga server (>= harga/patungan)", parseFloat(r[2].unitPrice) >= 3_000_000);

  // Checkout memeriksa ulang: campaign ditutup setelah masuk keranjang
  await db.update(schema.campaigns).set({ status: "closed" }).where(eq(schema.campaigns.id, q));
  const contact = { name: "Uji", phone: "+6281200000999", method: "transfer" as const };
  const closed = await cart.checkoutAction(slug, contact);
  check("checkout menolak campaign ditutup", !closed.success);

  await db.update(schema.campaigns).set({ status: "active" }).where(eq(schema.campaigns.id, q));
  await db.update(schema.cartItems).set({ unitPrice: "1.00" }).where(eq(schema.cartItems.id, r[0].id));
  const tampered = await cart.checkoutAction(slug, contact);
  check("checkout menolak nominal yang diubah di bawah minimum", !tampered.success);

  await db.update(schema.cartItems).set({ unitPrice: "100000.00" }).where(eq(schema.cartItems.id, r[0].id));
  const ok = await cart.checkoutAction(slug, contact);
  check("checkout sah berhasil", ok.success);
  if (ok.success) {
    invoiceIds.push(ok.data.invoiceId);
    const items = await db.select().from(schema.invoiceItems).where(eq(schema.invoiceItems.invoiceId, ok.data.invoiceId));
    check("tagihan berisi 3 baris donasi", items.length === 3 && items.every((i) => i.itemType === "donation"));
  } else console.log(ok.error);
} finally {
  if (invoiceIds.length) {
    await db.delete(schema.invoiceItems).where(inArray(schema.invoiceItems.invoiceId, invoiceIds));
    await db.delete(schema.invoices).where(inArray(schema.invoices.id, invoiceIds));
  }
  const token = [...jar.values()];
  if (token.length) {
    const cs = await db.select({ id: schema.carts.id }).from(schema.carts).where(inArray(schema.carts.sessionToken, token));
    for (const c of cs) {
      await db.delete(schema.cartItems).where(eq(schema.cartItems.cartId, c.id));
      await db.delete(schema.carts).where(eq(schema.carts.id, c.id));
    }
  }
  await db.delete(schema.qurbanAnimals).where(inArray(schema.qurbanAnimals.campaignId, made));
  await db.delete(schema.campaigns).where(inArray(schema.campaigns.id, made));
}
console.log(failed ? `GAGAL: ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
