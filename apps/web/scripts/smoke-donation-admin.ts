// Regresi audit modul Donasi — jalur pengurus, jurnal, dan laporan. Hanya untuk DB LOKAL.
//   SMOKE_I_KNOW=1 bun run --preload ./scripts/stub-server-only.ts scripts/smoke-donation-admin.ts
// @ts-ignore -- tipe "bun:test" tidak dipasang; skrip ini hanya dijalankan oleh Bun
import { mock } from "bun:test";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createTenantDb, upsertSetting } from "@jalajogja/db";

if (process.env.SMOKE_I_KNOW !== "1" || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Tolak: hanya DB lokal dengan SMOKE_I_KNOW=1"); process.exit(1);
}
let failed = 0;
const check = (name: string, ok: boolean, info?: unknown) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || info === undefined ? "" : "  " + JSON.stringify(info)}`); };

const slug = "forcreator";
const tenantDb = createTenantDb(slug);
const { db, schema } = tenantDb;
const [admin] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
if (!admin) { console.error("Butuh satu pengurus di tenant uji."); process.exit(1); }
const actor = { id: admin.id, role: "owner" };
mock.module("@/lib/tenant", () => ({ getTenantAccess: async () => ({ userId: "Tl6pfabaYjPLDNQmYYvYAO4a4EqND4lZ", tenantUser: actor }) }));
mock.module("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }));
mock.module("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));
mock.module("@/lib/auth", () => ({ auth: { api: { getSession: async () => null } } }));
mock.module("@/lib/wa-notify", () => ({
  notifyWa: async () => {}, waAppUrl: async () => "http://x", waRupiah: (n: number) => String(n),
  resolveChannelMode: async () => "email_first", resolveOrgName: async () => "Uji", resolveWaTemplateText: async () => null,
  waTextToEmailHtml: (t: string) => t, WA_TEMPLATE_SETTINGS_KEY: "wa_message_templates",
}));

const don = await import("../app/(dashboard)/app/[tenant]/donasi/actions");
const fin = await import("../app/(dashboard)/app/[tenant]/finance/actions");
const billing = await import("../app/(dashboard)/app/[tenant]/finance/billing/actions");

const tables = { transactions: schema.transactions, payments: schema.payments, invoices: schema.invoices, disbursements: schema.disbursements, donations: schema.donations, campaigns: schema.campaigns } as const;
const before: Record<string, Set<string>> = {};
for (const [k, t] of Object.entries(tables)) before[k] = new Set((await db.select({ id: t.id }).from(t)).map((r) => r.id));
const [oldMapping] = await db.select().from(schema.settings).where(and(eq(schema.settings.key, "account_mappings"), eq(schema.settings.group, "keuangan")));
const acc = new Map((await db.select({ id: schema.accounts.id, code: schema.accounts.code }).from(schema.accounts)).map((a) => [a.code, a.id]));
await upsertSetting(tenantDb, "account_mappings", "keuangan", {
  cash_default: acc.get("1101"), bank_default: acc.get("1102"), dana_titipan: acc.get("2200"),
  income_manual: acc.get("4000"), expense_default: (await db.select({ id: schema.accounts.id }).from(schema.accounts).where(eq(schema.accounts.type, "expense")).limit(1))[0]?.id,
});

/** Saldo bersih (debit − kredit) akun dari jurnal baru saja. */
async function balance(code: string) {
  const rows = await db.select({ type: schema.transactionEntries.type, amount: schema.transactionEntries.amount, tx: schema.transactionEntries.transactionId })
    .from(schema.transactionEntries).where(eq(schema.transactionEntries.accountId, acc.get(code)!));
  return rows.filter((r) => !before.transactions.has(r.tx)).reduce((s, r) => s + (r.type === "debit" ? 1 : -1) * Number(r.amount), 0);
}
const collected = async (id: string) => Number((await db.select({ v: schema.campaigns.collectedAmount }).from(schema.campaigns).where(eq(schema.campaigns.id, id)))[0].v);

try {
  const tag = `uji-admin-${Date.now()}`;
  const mk = async (type: "donasi" | "qurban", i: number) => (await db.insert(schema.campaigns)
    .values({ title: tag, slug: `${tag}-${i}`, status: "active", campaignType: type }).returning({ id: schema.campaigns.id }))[0].id;
  const c = await mk("donasi", 1);
  const q = await mk("qurban", 2);
  const base = { donationType: "donasi" as const, donorName: "Uji Admin", isAnonymous: false };

  // ── Input manual → tagihan → konfirmasi ──
  const made = await don.createDonationAction(slug, { ...base, campaignId: c, amount: 100000, method: "cash" });
  check("donasi manual dibuat", made.success, made);
  if (made.success) {
    check("tunai tanpa kode unik", made.data.uniqueCode === 0 && made.data.totalAmount === 100000, made.data);
    check("belum dijurnal & belum terkumpul", (await balance("2200")) === 0 && (await collected(c)) === 0);
    const [a, b] = await Promise.all([don.confirmDonationInvoiceAction(slug, made.data.invoiceId), don.confirmDonationInvoiceAction(slug, made.data.invoiceId)]);
    check("konfirmasi ganda hanya sekali", [a, b].filter((r) => r.success).length === 1, [a, b]);
    check("Dana Titipan bertambah 100rb", (await balance("2200")) === -100000, await balance("2200"));
    check("Kas bertambah 100rb", (await balance("1101")) === 100000);
    check("terkumpul 100rb", (await collected(c)) === 100000);
    check("tidak bisa dibatalkan setelah lunas", !(await don.cancelDonationInvoiceAction(slug, made.data.invoiceId)).success);
  }
  const cancel = await don.createDonationAction(slug, { ...base, campaignId: c, amount: 50000, method: "transfer" });
  if (cancel.success) {
    check("batal donasi manual", (await don.cancelDonationInvoiceAction(slug, cancel.data.invoiceId)).success);
    check("yang batal tidak bisa dikonfirmasi", !(await don.confirmDonationInvoiceAction(slug, cancel.data.invoiceId)).success);
  } else check("donasi transfer dibuat", false, cancel);

  // ── Qurban: biaya sembelih terpisah ──
  const kas0 = await balance("1101"), titip0 = await balance("2200"), pend0 = await balance("4000");
  const qur = await don.createDonationAction(slug, { ...base, donationType: "qurban", campaignId: q, amount: 3000000, slaughterFee: 150000, method: "cash" });
  check("qurban manual dibuat", qur.success, qur);
  if (qur.success) {
    check("konfirmasi qurban", (await don.confirmDonationInvoiceAction(slug, qur.data.invoiceId)).success);
    check("kas + 3.150.000", (await balance("1101")) - kas0 === 3150000);
    check("titipan hanya 3.000.000", (await balance("2200")) - titip0 === -3000000, (await balance("2200")) - titip0);
    check("biaya sembelih jadi pendapatan 150.000", (await balance("4000")) - pend0 === -150000, (await balance("4000")) - pend0);
    check("terkumpul tanpa biaya sembelih", (await collected(q)) === 3000000);
  }
  check("biaya sembelih ditolak di campaign biasa", !(await don.createDonationAction(slug, { ...base, campaignId: c, amount: 20000, slaughterFee: 5000, method: "cash" })).success);

  // ── Donasi lama (tabel donations) ──
  const legacy = async (n: number) => {
    const [d] = await db.insert(schema.donations).values({ donationNumber: `${tag}-${n}`, campaignId: c, donorName: "Lama", donationType: "donasi" }).returning({ id: schema.donations.id });
    const [p] = await db.insert(schema.payments).values({ number: `${tag}-PAY-${n}`, sourceType: "donation", sourceId: d.id, amount: "70000", uniqueCode: 0, method: "transfer", status: "submitted", payerName: "Lama" }).returning({ id: schema.payments.id });
    return { d: d.id, p: p.id };
  };
  const l1 = await legacy(1);
  const bank0 = await balance("1102"), col0 = await collected(c);
  const [x, y] = await Promise.all([don.confirmDonationAction(slug, l1.p), don.confirmDonationAction(slug, l1.p)]);
  check("donasi lama: konfirmasi ganda hanya sekali", [x, y].filter((r) => r.success).length === 1, [x, y]);
  check("transfer masuk akun Bank", (await balance("1102")) - bank0 === 70000, (await balance("1102")) - bank0);
  check("terkumpul naik sekali", (await collected(c)) - col0 === 70000);
  const l2 = await legacy(2);
  check("batal donasi lama", (await don.cancelDonationAction(slug, l2.d)).success);
  check("yang batal tidak bisa dikonfirmasi (lama)", !(await don.confirmDonationAction(slug, l2.p)).success);
  const l3 = await legacy(3);
  const col1 = await collected(c);
  check("konfirmasi dari Keuangan", (await fin.confirmPaymentAction(slug, l3.p)).success);
  check("Keuangan juga menaikkan terkumpul", (await collected(c)) - col1 === 70000);

  // ── Donasi lama yang tagihannya sudah lunas dari Billing tidak boleh dijurnal lagi ──
  const l4 = await legacy(4);
  await db.insert(schema.invoices).values({ invoiceNumber: `${tag}-INV`, sourceType: "donation", sourceId: l4.d, customerName: "Lama", subtotal: "70000", total: "70000", paidAmount: "70000", status: "paid" });
  const bank1 = await balance("1102");
  check("lunas di Billing: konfirmasi donasi ditolak", !(await don.confirmDonationAction(slug, l4.p)).success);
  check("lunas di Billing: konfirmasi Keuangan ditolak", !(await fin.confirmPaymentAction(slug, l4.p)).success);
  check("lunas di Billing: batal ditolak", !(await don.cancelDonationAction(slug, l4.d)).success);
  check("tidak ada jurnal baru", (await balance("1102")) === bank1);

  // ── Input lewat Keuangan → Pemasukan ──
  const viaFin = await fin.createLinkedPaymentAction(slug, { sourceType: "donation", campaignId: c, donorName: "Via Keuangan", donationAmount: 25000, method: "cash" });
  check("pemasukan donasi dibuat", viaFin.success, viaFin);
  if (viaFin.success) {
    const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, viaFin.data.paymentId));
    check("menjadi pembayaran tagihan", p.sourceType === "invoice" && p.status === "submitted");
    const col2 = await collected(c);
    check("verifikasi lewat Billing", (await billing.verifySubmittedPaymentAction(slug, p.id, 25000)).success);
    check("terkumpul + 25rb", (await collected(c)) - col2 === 25000);
  }

  // ── Penyaluran ──
  check("penyaluran wajib campaign", !(await fin.createDisbursementAction(slug, { purposeType: "donation_payout", amount: 1000, method: "cash", recipientName: "X" })).success);
  const titip1 = await balance("2200");
  const dis = await fin.createDisbursementAction(slug, { purposeType: "donation_payout", campaignId: c, amount: 40000, method: "cash", recipientName: "Penerima" });
  check("penyaluran diajukan", dis.success, dis);
  if (dis.success) {
    await fin.approveDisbursementAction(slug, dis.data.disbursementId);
    const [m, n] = await Promise.all([fin.markDisbursementPaidAction(slug, dis.data.disbursementId), fin.markDisbursementPaidAction(slug, dis.data.disbursementId)]);
    check("cairkan ganda hanya sekali", [m, n].filter((r) => r.success).length === 1, [m, n]);
    check("Dana Titipan berkurang 40rb", (await balance("2200")) - titip1 === 40000, (await balance("2200")) - titip1);
  }

  check("penyaluran melebihi dana ditolak", !(await fin.createDisbursementAction(slug, { purposeType: "donation_payout", campaignId: c, amount: 999_000_000, method: "cash", recipientName: "X" })).success);

  // ── Laporan keuangan ──
  const today = new Date().toISOString().slice(0, 10);
  const lr = await fin.getLaporanLabaRugiAction(slug, "2000-01-01", "2100-01-01");
  const ak = await fin.getLaporanArusKasAction(slug, "2000-01-01", "2100-01-01");
  const ns = await fin.getLaporanNeracaSaldoAction(slug, "2000-01-01", "2100-01-01");
  check("laporan bisa dibuat", lr.success && ak.success && ns.success, [lr, ak, ns].filter((r) => !r.success));
  if (lr.success) check("donasi tidak muncul sebagai pendapatan", !JSON.stringify(lr.data).includes("Dana Titipan"));
  if (ns.success) console.log("      neraca saldo:", JSON.stringify(ns.data).slice(0, 300));

  // ── Campaign & hewan ──
  check("campaign berdonasi tidak bisa dihapus", !(await don.deleteCampaignAction(slug, c)).success);
  const animals = [{ animalType: "sapi" as const, price: 21000000, stock: 1, split: 7, isActive: true }];
  check("simpan hewan", (await don.saveQurbanAnimalsAction(slug, q, animals)).success);
  const [h1] = await db.select().from(schema.qurbanAnimals).where(eq(schema.qurbanAnimals.campaignId, q));
  await don.saveQurbanAnimalsAction(slug, q, [{ ...animals[0], price: 22000000 }]);
  const h2 = await db.select().from(schema.qurbanAnimals).where(eq(schema.qurbanAnimals.campaignId, q));
  check("ID hewan tetap setelah disimpan ulang", h2.length === 1 && h2[0].id === h1.id && Number(h2[0].price) === 22000000);
  void today;
} finally {
  // Bersihkan hanya baris yang dibuat skrip ini
  const created = async (k: keyof typeof tables) => (await db.select({ id: tables[k].id }).from(tables[k])).map((r) => r.id).filter((id) => !before[k].has(id));
  const inv = await created("invoices"), pay = await created("payments"), trx = await created("transactions");
  if (inv.length) {
    await db.delete(schema.invoicePayments).where(inArray(schema.invoicePayments.invoiceId, inv));
    await db.delete(schema.invoiceItems).where(inArray(schema.invoiceItems.invoiceId, inv));
  }
  if (pay.length) await db.delete(schema.payments).where(inArray(schema.payments.id, pay));
  const dis = await created("disbursements");
  if (dis.length) await db.delete(schema.disbursements).where(inArray(schema.disbursements.id, dis));
  if (inv.length) await db.delete(schema.invoices).where(inArray(schema.invoices.id, inv));
  if (trx.length) {
    await db.delete(schema.transactionEntries).where(inArray(schema.transactionEntries.transactionId, trx));
    await db.delete(schema.transactions).where(inArray(schema.transactions.id, trx));
  }
  const dn = await created("donations");
  if (dn.length) await db.delete(schema.donations).where(inArray(schema.donations.id, dn));
  const cp = await created("campaigns");
  if (cp.length) {
    await db.delete(schema.qurbanAnimals).where(inArray(schema.qurbanAnimals.campaignId, cp));
    await db.delete(schema.campaigns).where(inArray(schema.campaigns.id, cp));
  }
  if (oldMapping) await upsertSetting(tenantDb, "account_mappings", "keuangan", oldMapping.value as object);
  else await db.delete(schema.settings).where(and(eq(schema.settings.key, "account_mappings"), eq(schema.settings.group, "keuangan")));
}
console.log(failed ? `GAGAL: ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
