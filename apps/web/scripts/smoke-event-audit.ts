// Regresi audit modul Event (docs/audit-event-2026-12.md). Hanya untuk DB LOKAL.
//   SMOKE_I_KNOW=1 bun run --preload ./scripts/stub-server-only.ts scripts/smoke-event-audit.ts
// @ts-ignore -- tipe "bun:test" tidak dipasang; skrip ini hanya dijalankan oleh Bun
import { mock } from "bun:test";
import { and, eq, inArray, isNotNull, like, or } from "drizzle-orm";
import { createTenantDb, db as publicDb, members, contacts } from "@jalajogja/db";
import { allowedLogoUrl, escapeHtml } from "../lib/certificate-safety";

if (process.env.SMOKE_I_KNOW !== "1" || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Tolak: hanya DB lokal dengan SMOKE_I_KNOW=1"); process.exit(1);
}
let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };

check("escape HTML", escapeHtml(`<img src=x onerror="a">`) === "&lt;img src=x onerror=&quot;a&quot;&gt;");
const store = "http://localhost:9000";
check("logo dari penyimpanan sendiri boleh", !!allowedLogoUrl("http://localhost:9000/tenant-x/logo.png", store));
check("logo https domain publik boleh", !!allowedLogoUrl("https://cdn.contoh.org/logo.png", store));
for (const bad of ["http://127.0.0.1:3002/", "https://169.254.169.254/x", "https://localhost/x", "https://[::1]/x",
  "https://2130706433/x", "https://gowa.internal/x", "http://contoh.org/logo.png", "file:///etc/passwd", "data:text/html,a"]) {
  check(`logo ditolak: ${bad}`, allowedLogoUrl(bad, store) === null);
}

// E1 — event baru menyimpan pengaman tiket
const actor = { id: "", role: "owner" };
const [admin] = await createTenantDb("forcreator").db.select({ id: createTenantDb("forcreator").schema.users.id }).from(createTenantDb("forcreator").schema.users).limit(1);
if (!admin) { console.error("Butuh minimal satu pengurus di tenant uji."); process.exit(1); }
actor.id = admin.id;
mock.module("@/lib/tenant", () => ({ // userId = bentuk ID Better Auth (BUKAN UUID), sama seperti sesi asli
  getTenantAccess: async () => ({ userId: "Tl6pfabaYjPLDNQmYYvYAO4a4EqND4lZ", tenantUser: actor }) }));
mock.module("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }));
const { createEventAction } = await import("../app/(dashboard)/app/[tenant]/event/actions");
const slug = "forcreator";
const res = await createEventAction(slug, {
  title: "Uji Audit", slug: `uji-audit-${Date.now()}`, eventType: "offline", status: "draft",
  showAttendeeList: false, showTicketCount: true, requireApproval: false, showDonationPrompt: false,
  enableCustomForm: false, customFormFields: [], showAttendeeStats: false, attendeeStatsBy: [],
  tickets: [{ name: "Khusus", price: 0, isActive: true, sortOrder: 0, requiresMembership: true, requiresRegistration: true }],
});
check("event uji dibuat", res.success);
if (res.success) {
  const { db, schema } = createTenantDb(slug);
  const [t] = await db.select().from(schema.eventTickets).where(eq(schema.eventTickets.eventId, res.data.eventId));
  check("E1 requiresMembership tersimpan", t?.requiresMembership === true);
  check("E1 requiresRegistration tersimpan", t?.requiresRegistration === true);
  await db.delete(schema.eventTickets).where(eq(schema.eventTickets.eventId, res.data.eventId));
  await db.delete(schema.events).where(eq(schema.events.id, res.data.eventId));
}

// ── Tahap 2 — aturan penjualan tiket (jalur publik) ──────────────────────────
const jar = new Map<string, string>();
mock.module("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": "203.0.113.9" }),
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => { jar.set(n, v); }, delete: (n: string) => { jar.delete(n); },
  }),
}));
mock.module("@/lib/auth", () => ({ auth: { api: { getSession: async () => null } } }));
mock.module("@/lib/wa-notify", () => ({ notifyWa: async () => {}, waAppUrl: async () => "http://x", waRupiah: (n: number) => String(n) }));

const ev = await import("../app/(dashboard)/app/[tenant]/event/actions");
const cart = await import("../app/(public)/[tenant]/cart/actions");
const { sanitizeCustomAnswers, validateAttendee } = await import("../lib/event-custom-form");
const { ownedRegistrationWhere } = await import("../lib/event-ownership.server");
const { db, schema } = createTenantDb(slug);
const tag = `uji-audit2-${Date.now()}`;
const made: string[] = [];
let n = 0;
async function makeEvent(o: { quota?: number | null; price?: number; approval?: boolean; endsPast?: boolean; status?: "draft" | "published" } = {}) {
  const r = await ev.createEventAction(slug, {
    title: tag, slug: `${tag}-${++n}`, eventType: "offline", status: o.status ?? "published",
    showAttendeeList: false, showTicketCount: true, requireApproval: !!o.approval, showDonationPrompt: false,
    enableCustomForm: false, customFormFields: [], showAttendeeStats: false, attendeeStatsBy: [],
    tickets: [{ name: "T", price: o.price ?? 0, quota: o.quota ?? null, isActive: true, sortOrder: 0,
      saleEndsAt: o.endsPast ? "2020-01-01T00:00:00Z" : null, requiresMembership: false, requiresRegistration: false }],
  });
  if (!r.success) throw new Error(r.error);
  made.push(r.data.eventId);
  const [t] = await db.select().from(schema.eventTickets).where(eq(schema.eventTickets.eventId, r.data.eventId));
  return { eventId: r.data.eventId, ticketId: t!.id };
}
const who = (i: number) => ({ attendeeName: `Peserta ${i}`, attendeeEmail: `p${i}-${tag}@example.test` });
const regsOf = (eventId: string) => db.select().from(schema.eventRegistrations).where(eq(schema.eventRegistrations.eventId, eventId));
const buyer = () => ({ method: "transfer" as never, name: "Pembeli Uji", phone: `08990${String(Date.now()).slice(-7)}${n}`, email: `beli-${tag}@example.test` });

try {
  check("HP/email wajib", !validateAttendee("A", null, "").ok);
  const s = sanitizeCustomAnswers([{ key: "asal", label: "Asal", type: "text", required: true }], { asal: "Jogja", sourceInvoiceId: "x" });
  check("kunci liar pada jawaban form dibuang", s.ok && JSON.stringify(s.answers) === '{"asal":"Jogja"}');
  check("field wajib diperiksa di server", !sanitizeCustomAnswers([{ key: "a", label: "A", type: "text", required: true }], {}).ok);

  const past = await makeEvent({ endsPast: true });
  check("daftar: periode jual lewat ditolak", !(await ev.registerForEventAction(slug, { ...past, ...who(1) })).success);
  check("keranjang: periode jual lewat ditolak", !(await ev.addEventTicketToCartAction(slug, { ...past, ...who(1) })).success);
  const draft = await makeEvent({ status: "draft" });
  check("keranjang: event draf ditolak", !(await ev.addEventTicketToCartAction(slug, { ...draft, ...who(1) })).success);

  const race = await makeEvent({ quota: 1 });
  const both = await Promise.all([2, 3, 4].map((i) => ev.registerForEventAction(slug, { ...race, ...who(i) })));
  check("kuota 1, tiga pendaftar bersamaan → satu lolos", both.filter((r) => r.success).length === 1 && (await regsOf(race.eventId)).length === 1);

  check("keranjang: tiket tak bisa disisipkan lewat addToCart",
    !(await cart.addToCartAction(slug, { itemType: "ticket", itemId: race.ticketId, name: "T", unitPrice: 0 })).success);

  const c = await makeEvent({ quota: 1 });
  jar.clear();
  const added = await ev.addEventTicketToCartAction(slug, { ...c, ...who(5) });
  check("keranjang: tiket masuk", added.success);
  if (added.success) {
    check("keranjang: jumlah tiket tidak bisa dinaikkan", !(await cart.updateCartItemQtyAction(slug, added.data.cartItemId, 3)).success);
    const mine = jar.get("cart_session")!; jar.set("cart_session", "orang-lain");
    check("keranjang: orang lain tak bisa menghapus", !(await cart.removeCartItemAction(slug, added.data.cartItemId)).success);
    jar.set("cart_session", mine);
    await ev.registerForEventAction(slug, { ...c, ...who(6) }); // kuota diambil orang lain dulu
    const out = await cart.checkoutAction(slug, buyer());
    check("checkout: kuota habis ditolak", !out.success && /Kuota/.test(out.error));
  }

  const paid = await makeEvent({ quota: 1, price: 50000 });
  jar.clear();
  await ev.addEventTicketToCartAction(slug, { ...paid, ...who(7) });
  const co = await cart.checkoutAction(slug, buyer());
  check("checkout berbayar membuat tagihan", co.success);
  check("tagihan belum lunas menahan kuota", !(await ev.registerForEventAction(slug, { ...paid, ...who(8) })).success);
  if (co.success) {
    await db.update(schema.invoices).set({ dueDate: "2020-01-01" }).where(eq(schema.invoices.id, co.data.invoiceId));
    check("tagihan lewat jatuh tempo melepas kuota", (await ev.registerForEventAction(slug, { ...paid, ...who(8) })).success);
  }

  const appr = await makeEvent({ approval: true });
  await ev.registerForEventAction(slug, { ...appr, ...who(9) });
  jar.clear();
  await ev.addEventTicketToCartAction(slug, { ...appr, ...who(10) });
  const co2 = await cart.checkoutAction(slug, buyer());
  const apprRegs = await regsOf(appr.eventId);
  check("perlu persetujuan: daftar & keranjang sama-sama menunggu", co2.success && apprRegs.length === 2 && apprRegs.every((r) => r.status === "pending"));

  const chk = await makeEvent();
  const r1 = await ev.registerForEventAction(slug, { ...chk, ...who(12) });
  if (r1.success) check("check-in manual oleh admin berhasil", (await ev.checkInRegistrationAction(slug, r1.data.registrationId)).success);
  await ev.registerForEventAction(slug, { ...chk, ...who(13) });
  const q = (await regsOf(chk.eventId)).find((r) => r.status === "confirmed");
  check("check-in lewat QR berhasil", !!q && (await ev.checkInByTokenAction(slug, chk.eventId, q.checkinToken)).success);

  // E3 — kepemilikan: email hanya dihitung bila terverifikasi
  const own = await makeEvent();
  await ev.registerForEventAction(slug, { ...own, ...who(20) });
  const found = async (emailVerified: boolean) => {
    const where = ownedRegistrationWhere(schema, { memberId: null, profileId: null, email: who(20).attendeeEmail.toUpperCase(), emailVerified });
    return where ? (await db.select().from(schema.eventRegistrations).where(and(eq(schema.eventRegistrations.eventId, own.eventId), where))).length : 0;
  };
  check("email belum terverifikasi tidak membuka pendaftaran", (await found(false)) === 0);
  check("email terverifikasi membuka pendaftaran tamu", (await found(true)) === 1);

  // E11 — tamu memakai email anggota: tagihan boleh tertaut, pendaftaran TIDAK
  const [victim] = await publicDb.select({ id: members.id, email: contacts.email }).from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId)).where(isNotNull(contacts.email)).limit(1);
  if (victim) {
    const g = await makeEvent();
    jar.clear();
    await ev.addEventTicketToCartAction(slug, { ...g, ...who(21), attendeeEmail: victim.email! });
    const out = await cart.checkoutAction(slug, { ...buyer(), email: victim.email! });
    const [r] = await regsOf(g.eventId);
    check("tamu dengan email anggota: pendaftaran tidak atas nama anggota", out.success && !!r && r.memberId === null && r.profileId === null);
    if (out.success) {
      await db.delete(schema.invoiceItems).where(eq(schema.invoiceItems.invoiceId, out.data.invoiceId));
      await db.delete(schema.invoices).where(eq(schema.invoices.id, out.data.invoiceId));
    }
  } else console.log("LEWATI  E11: tidak ada anggota ber-email di DB lokal");

  // E9 — konfirmasi ganda
  const e9 = await makeEvent({ price: 40000 });
  const reg = await ev.registerForEventAction(slug, { ...e9, ...who(11) });
  if (reg.success) {
    const accounts = await db.select({ id: schema.accounts.id }).from(schema.accounts).limit(2);
    const where = and(eq(schema.settings.key, "account_mappings"), eq(schema.settings.group, "keuangan"));
    const [old] = await db.select().from(schema.settings).where(where);
    const value = { cash_default: accounts[0]!.id, event_income: accounts[1]!.id };
    if (old) await db.update(schema.settings).set({ value }).where(where);
    else await db.insert(schema.settings).values({ key: "account_mappings", group: "keuangan", value });
    const [pay] = await db.insert(schema.payments).values({ number: `UJI-${Date.now()}`, sourceType: "event_registration",
      sourceId: reg.data.registrationId, amount: "40000", method: "transfer", status: "pending" }).returning();
    const r = await Promise.all([1, 2].map(() => ev.confirmRegistrationPaymentAction(slug, pay!.id)));
    const journals = await db.select().from(schema.transactions).where(like(schema.transactions.description, `%${pay!.number}%`));
    check("konfirmasi ganda → satu jurnal", r.filter((x) => x.success).length === 1 && journals.length === 1);
    for (const j of journals) await db.delete(schema.transactions).where(eq(schema.transactions.id, j.id));
    await db.delete(schema.payments).where(eq(schema.payments.id, pay!.id));
    if (old) await db.update(schema.settings).set({ value: old.value }).where(where); else await db.delete(schema.settings).where(where);
  }
  // Toko — konfirmasi pembayaran pesanan lama (ID pengurus + klik ganda)
  const toko = await import("../app/(dashboard)/app/[tenant]/toko/actions");
  const where = and(eq(schema.settings.key, "account_mappings"), eq(schema.settings.group, "keuangan"));
  const [old] = await db.select().from(schema.settings).where(where);
  const acc = await db.select({ id: schema.accounts.id }).from(schema.accounts).limit(2);
  const value = { cash_default: acc[0]!.id, bank_default: acc[0]!.id, income_toko: acc[1]!.id };
  if (old) await db.update(schema.settings).set({ value }).where(where);
  else await db.insert(schema.settings).values({ key: "account_mappings", group: "keuangan", value });
  const [product] = await db.insert(schema.products).values({ name: tag, slug: tag, price: "1000", stock: 5 }).returning();
  const [order] = await db.insert(schema.orders).values({ orderNumber: `UJI-${Date.now()}`, customerName: "Uji", subtotal: "1000", total: "1000" }).returning();
  await db.insert(schema.orderItems).values({ orderId: order!.id, productId: product!.id, productName: tag, qty: 1, priceAtOrder: "1000", subtotal: "1000" });
  const [pay] = await db.insert(schema.payments).values({ number: `UJI-T-${Date.now()}`, sourceType: "order", sourceId: order!.id, amount: "1000", method: "transfer", status: "pending" }).returning();
  try {
    const r = await Promise.all([1, 2].map(() => toko.confirmOrderPaymentAction(slug, pay!.id)));
    const journals = await db.select().from(schema.transactions).where(like(schema.transactions.description, `%${pay!.number}%`));
    const [p] = await db.select({ stock: schema.products.stock }).from(schema.products).where(eq(schema.products.id, product!.id));
    check("toko: konfirmasi berhasil sekali, satu jurnal, stok turun 1", r.filter((x) => x.success).length === 1 && journals.length === 1 && p!.stock === 4);
    for (const j of journals) await db.delete(schema.transactions).where(eq(schema.transactions.id, j.id));
  } finally {
    await db.delete(schema.payments).where(eq(schema.payments.id, pay!.id));
    await db.delete(schema.orderItems).where(eq(schema.orderItems.orderId, order!.id));
    await db.delete(schema.orders).where(eq(schema.orders.id, order!.id));
    await db.delete(schema.products).where(eq(schema.products.id, product!.id));
    if (old) await db.update(schema.settings).set({ value: old.value }).where(where); else await db.delete(schema.settings).where(where);
  }
  // ── Tahap 4 — batal, gugur, dan aksi pemilik ───────────────────────────────
  const pa = await import("../app/(dashboard)/app/[tenant]/event/participant-actions");
  const billing = await import("../app/(dashboard)/app/[tenant]/finance/billing/actions");
  const { lapseUnpaidTicketInvoices } = await import("../lib/event-registration-lifecycle.server");
  const invoiceOf = async (regId: string) => (await db.select().from(schema.invoices).where(eq(schema.invoices.sourceId, regId)))[0];
  const regById = async (id: string) => (await db.select().from(schema.eventRegistrations).where(eq(schema.eventRegistrations.id, id)))[0]!;
  const yesterday = "2020-01-01";

  const a = await makeEvent({ quota: 1, price: 30000 });
  const ra = await ev.registerForEventAction(slug, { ...a, ...who(30) });
  if (!ra.success) throw new Error(ra.error);
  const inv = (await invoiceOf(ra.data.registrationId))!;
  check("batal tagihan → pendaftaran ikut batal", (await billing.cancelInvoiceAction(slug, inv.id, "uji")).success && (await regById(ra.data.registrationId)).status === "cancelled");
  check("kembalikan → menunggu, tagihan dibuka lagi", (await pa.restoreRegistrationAction(slug, ra.data.registrationId)).success
    && (await regById(ra.data.registrationId)).status === "pending" && (await invoiceOf(ra.data.registrationId))!.status === "pending");
  check("batal pendaftaran → tagihan ikut batal", (await ev.cancelRegistrationAction(slug, ra.data.registrationId)).success
    && (await invoiceOf(ra.data.registrationId))!.status === "cancelled");

  const rb = await ev.registerForEventAction(slug, { ...a, ...who(31) });
  if (!rb.success) throw new Error(rb.error);
  const full = await pa.restoreRegistrationAction(slug, ra.data.registrationId);
  check("kembalikan saat penuh → diperingatkan dulu", !full.success && full.code === "full");

  await db.update(schema.invoices).set({ dueDate: yesterday }).where(eq(schema.invoices.sourceId, rb.data.registrationId));
  await lapseUnpaidTicketInvoices(slug);
  const lapsed = await regById(rb.data.registrationId);
  check("lewat jatuh tempo → gugur, tagihan batal", lapsed.status === "cancelled" && !!(lapsed.customFields as Record<string, unknown>)?.lapsedAt
    && (await invoiceOf(rb.data.registrationId))!.status === "cancelled");

  const rc = await ev.registerForEventAction(slug, { ...a, ...who(32) });
  check("kuota lepas setelah gugur", rc.success);
  if (rc.success) {
    await db.update(schema.invoices).set({ dueDate: yesterday, createdAt: new Date("2025-01-01") }).where(eq(schema.invoices.sourceId, rc.data.registrationId));
    await lapseUnpaidTicketInvoices(slug);
    check("tagihan lama (sebelum aturan) tidak digugurkan", (await regById(rc.data.registrationId)).status === "pending");
    check("pemilik terima tanpa bayar", (await pa.confirmWithoutPaymentAction(slug, rc.data.registrationId)).success);
    await db.update(schema.invoices).set({ createdAt: new Date() }).where(eq(schema.invoices.sourceId, rc.data.registrationId));
    await lapseUnpaidTicketInvoices(slug);
    check("yang sudah diterima tidak digugurkan", (await regById(rc.data.registrationId)).status === "confirmed");
  }

  // tiket keranjang: gugur → tampil sebagai pendaftaran → dikembalikan → lunas → dikonfirmasi
  const k = await makeEvent({ quota: 5, price: 20000 });
  jar.clear();
  await ev.addEventTicketToCartAction(slug, { ...k, ...who(33) });
  const co4 = await cart.checkoutAction(slug, buyer());
  if (!co4.success) throw new Error(co4.error);
  await db.update(schema.invoices).set({ dueDate: yesterday }).where(eq(schema.invoices.id, co4.data.invoiceId));
  await lapseUnpaidTicketInvoices(slug);
  let [kr] = await regsOf(k.eventId);
  check("tiket keranjang gugur & tetap terlihat", kr?.status === "cancelled");
  check("kembalikan tiket keranjang", !!kr && (await pa.restoreRegistrationAction(slug, kr.id)).success);
  const { createEventRegistrationsFromInvoiceTickets } = await import("../lib/event-registration-sync.server");
  await db.transaction(async (tx) => { await createEventRegistrationsFromInvoiceTickets(tx as never, createTenantDb(slug), co4.data.invoiceId, null, null); });
  [kr] = await regsOf(k.eventId);
  check("setelah lunas → dikonfirmasi, tetap satu baris", kr?.status === "confirmed" && (await regsOf(k.eventId)).length === 1);

  // tambah peserta & check-in
  const p = await makeEvent({ quota: 1 });
  check("tambah peserta", (await pa.addParticipantAction(slug, p.eventId, { ticketId: p.ticketId, name: "Datang di tempat" })).success);
  const over = await pa.addParticipantAction(slug, p.eventId, { ticketId: p.ticketId, name: "Kedua" });
  check("penuh → diperingatkan", !over.success && over.code === "full");
  check("pemilik tetap bisa memasukkan", (await pa.addParticipantAction(slug, p.eventId, { ticketId: p.ticketId, name: "Kedua" }, true)).success);
  actor.role = "ketua";
  const notOwner = await pa.addParticipantAction(slug, p.eventId, { ticketId: p.ticketId, name: "Ketiga" }, true);
  check("bukan pemilik tidak bisa melewati kuota", !notOwner.success);
  if (rc.success) check("bukan pemilik tidak bisa terima tanpa bayar", !(await pa.confirmWithoutPaymentAction(slug, rc.data.registrationId)).success);
  actor.role = "owner";
  const w = await makeEvent({ approval: true });
  const rw = await ev.registerForEventAction(slug, { ...w, ...who(34) });
  if (rw.success) check("check-in ditolak sebelum dikonfirmasi", !(await ev.checkInRegistrationAction(slug, rw.data.registrationId)).success);
  // ── Temuan audit keamanan ──────────────────────────────────────────────────
  const hasError = async (regId: string) => (await regById(regId)).status;
  const h = await makeEvent({ quota: 3, price: 25000 });
  const h1 = await ev.registerForEventAction(slug, { ...h, ...who(40) });
  if (!h1.success) throw new Error(h1.error);
  const hinv = (await invoiceOf(h1.data.registrationId))!;
  await billing.cancelInvoiceAction(slug, hinv.id, "uji");
  check("batal dua kali ditolak", !(await billing.cancelInvoiceAction(slug, hinv.id, "lagi")).success);
  check("aktifkan kembali tagihan → peserta hidup lagi", (await billing.reactivateInvoiceAction(slug, hinv.id)).success && (await hasError(h1.data.registrationId)) === "pending");
  actor.role = "ketua";
  check("bukan pemilik tak bisa menyetujui peserta belum bayar", !(await ev.approveRegistrationAction(slug, h1.data.registrationId)).success);
  actor.role = "owner";

  // bukti baru ditolak → tidak digugurkan; setelah tenggang → gugur
  const [rej] = await db.insert(schema.payments).values({ number: `UJI-R-${Date.now()}`, sourceType: "invoice", sourceId: hinv.id, amount: "25000", method: "transfer", status: "rejected" }).returning();
  await db.update(schema.invoices).set({ dueDate: yesterday }).where(eq(schema.invoices.id, hinv.id));
  await lapseUnpaidTicketInvoices(slug);
  check("bukti baru ditolak → tidak digugurkan", (await hasError(h1.data.registrationId)) === "pending");
  await db.update(schema.payments).set({ updatedAt: new Date("2025-01-01") }).where(eq(schema.payments.id, rej!.id));
  await db.update(schema.invoices).set({ sourceType: "manual" }).where(eq(schema.invoices.id, hinv.id));
  await lapseUnpaidTicketInvoices(slug);
  check("tagihan buatan admin tidak digugurkan", (await hasError(h1.data.registrationId)) === "pending");
  await db.update(schema.invoices).set({ sourceType: "event_registration" }).where(eq(schema.invoices.id, hinv.id));
  await lapseUnpaidTicketInvoices(slug);
  check("setelah tenggang → gugur", (await hasError(h1.data.registrationId)) === "cancelled");
  await db.delete(schema.payments).where(eq(schema.payments.id, rej!.id));

  // baris tiket ganda di keranjang
  const d = await makeEvent({ quota: 1 });
  jar.clear();
  const d1 = await ev.addEventTicketToCartAction(slug, { ...d, ...who(41) });
  if (d1.success) {
    const [row] = await db.select().from(schema.cartItems).where(eq(schema.cartItems.id, d1.data.cartItemId));
    const { id: _id, ...copy } = row!;
    await db.insert(schema.cartItems).values(copy);
    check("tiket ganda di keranjang ditolak", !(await cart.checkoutAction(slug, buyer())).success);
    await db.delete(schema.cartItems).where(eq(schema.cartItems.cartId, row!.cartId));
  }

  // diterima tanpa bayar tidak ikut batal bersama tagihan
  const nb = await ev.registerForEventAction(slug, { ...h, ...who(42) });
  if (nb.success) {
    await pa.confirmWithoutPaymentAction(slug, nb.data.registrationId);
    await billing.cancelInvoiceAction(slug, (await invoiceOf(nb.data.registrationId))!.id, "uji");
    check("diterima tanpa bayar tetap terdaftar saat tagihan dibatalkan", (await hasError(nb.data.registrationId)) === "confirmed");
  }

  // kunci sistem dari klien diabaikan
  const kk = await makeEvent({ quota: 3, price: 25000 });
  const k1 = await ev.registerForEventAction(slug, { ...kk, ...who(60) });
  if (k1.success) {
    await ev.updateRegistrationDataAction(slug, k1.data.registrationId, { attendeeName: "Uji", attendeePhone: "081200000060", customFieldAnswers: { acceptedWithoutPayment: true, sourceInvoiceId: "x" } } as never);
    const cf = ((await regById(k1.data.registrationId)).customFields ?? {}) as Record<string, unknown>;
    check("kunci sistem dari klien diabaikan", !cf.acceptedWithoutPayment && !cf.sourceInvoiceId);
    // bukti ditolak → jatuh tempo diperpanjang
    const kinv = (await invoiceOf(k1.data.registrationId))!;
    const [p] = await db.insert(schema.payments).values({ number: `UJI-G-${Date.now()}`, sourceType: "invoice", sourceId: kinv.id, amount: "25000", method: "transfer", status: "submitted" }).returning();
    await db.insert(schema.invoicePayments).values({ invoiceId: kinv.id, paymentId: p!.id, amount: "25000" });
    await db.update(schema.invoices).set({ status: "waiting_verification", dueDate: yesterday }).where(eq(schema.invoices.id, kinv.id));
    const rejected = await billing.rejectPaymentAction(slug, p!.id, "uji buram");
    check("bukti ditolak → jatuh tempo diperpanjang", rejected.success && String((await invoiceOf(k1.data.registrationId))!.dueDate) > yesterday);
    await db.delete(schema.invoicePayments).where(eq(schema.invoicePayments.paymentId, p!.id));
    await db.delete(schema.payments).where(eq(schema.payments.id, p!.id));
  }

  // 15 checkout bersamaan (pool 10 koneksi) tidak boleh macet
  const many = await makeEvent({ quota: 5, price: 10000 });
  const tokens: string[] = [];
  for (let n2 = 0; n2 < 15; n2++) {
    jar.clear();
    const r = await ev.addEventTicketToCartAction(slug, { ...many, ...who(100 + n2) });
    if (r.success) tokens.push(jar.get("cart_session")!);
  }
  // cookie dibaca di awal tiap panggilan → set lalu panggil berurutan, transaksinya berjalan bersamaan
  const runs: Promise<{ success: boolean }>[] = [];
  for (const [n3, token] of tokens.entries()) {
    jar.set("cart_session", token);
    runs.push(cart.checkoutAction(slug, { ...buyer(), email: `ramai${n3}-${tag}@example.test`, phone: `08991${String(Date.now()).slice(-6)}${n3}` }));
    await new Promise((r) => setTimeout(r, 15));
  }
  const settled = await Promise.race([Promise.all(runs), new Promise<null>((r) => setTimeout(() => r(null), 40_000))]);
  console.log("INFO tiket di keranjang:", tokens.length, "berhasil:", settled?.filter((r) => r.success).length, [...new Set(settled?.map((r) => (r as { error?: string }).error ?? "ok"))].join(" | "));
  check("15 checkout bersamaan selesai (tidak macet)", !!settled);
  if (settled) {
    const made5 = await db.select().from(schema.invoiceItems).where(eq(schema.invoiceItems.itemId, many.ticketId));
    console.log("INFO tagihan dibuat:", made5.length);
    check("...dan tidak melampaui kuota 5", made5.length === 5);
  }
} finally {
  const tickets = made.length ? await db.select({ id: schema.eventTickets.id }).from(schema.eventTickets).where(inArray(schema.eventTickets.eventId, made)) : [];
  const invs = await db.select({ id: schema.invoices.id }).from(schema.invoices).where(or(
    like(schema.invoices.customerEmail, `%${tag}%`)));
  for (const i of invs) {
    await db.delete(schema.invoiceItems).where(eq(schema.invoiceItems.invoiceId, i.id));
    await db.delete(schema.invoices).where(eq(schema.invoices.id, i.id));
  }
  if (tickets.length) await db.delete(schema.cartItems).where(inArray(schema.cartItems.itemId, tickets.map((t) => t.id)));
  for (const id of made) {
    await db.delete(schema.eventRegistrations).where(eq(schema.eventRegistrations.eventId, id));
    await db.delete(schema.eventTickets).where(eq(schema.eventTickets.eventId, id));
    await db.delete(schema.events).where(eq(schema.events.id, id));
  }
}
console.log(failed ? `GAGAL: ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
