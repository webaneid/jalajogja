import "server-only";
import { and, eq } from "drizzle-orm";
import {
  createLinkedInvoice, createTenantDb, generateFinancialNumber, db as publicDb, tenantMemberships, tenants,
} from "@jalajogja/db";
import { isUuid } from "@/lib/address-book";
import { normalizePhone } from "@/lib/phone";
import { DONATION_MAX } from "@/lib/donation-rules";

export type ManualDonationInput = {
  campaignId:      string | null;
  donationType:    "donasi" | "zakat" | "wakaf" | "qurban";
  donorName:       string;
  donorPhone?:     string | null;
  donorEmail?:     string | null;
  donorMessage?:   string | null;
  isAnonymous?:    boolean;
  memberId?:       string | null;
  amount:          number;              // uang donasi (di luar biaya sembelih)
  slaughterFee?:   number;              // qurban saja — jadi pendapatan, bukan Dana Titipan
  method:          "cash" | "transfer" | "qris";
  bankAccountRef?: string | null;
  qrisAccountRef?: string | null;
  payerBank?:      string | null;
  transferDate?:   string | null;
  proofUrl?:       string | null;
};

const TYPE_NAME = { donasi: "Donasi Umum", zakat: "Zakat", wakaf: "Wakaf", qurban: "Qurban" } as const;
const validAmount = (n: number) => Number.isInteger(n) && n > 0 && n <= DONATION_MAX;

/**
 * Donasi yang diinput pengurus = tagihan biasa + pembayaran `submitted`, jadi satu jalur dengan donasi publik
 * (konfirmasi, jurnal, terkumpul, daftar donatur). Minimum Rp 10.000 hanya untuk publik: uang tunai yang
 * sungguh diterima tetap harus bisa dicatat. Pemanggil WAJIB sudah mengotorisasi.
 */
export async function createManualDonationInvoice(
  slug: string, data: ManualDonationInput, actorUserId: string,
): Promise<{ ok: true; invoiceId: string; paymentId: string; uniqueCode: number; totalAmount: number } | { ok: false; error: string }> {
  const donorName = data.donorName.trim().slice(0, 150);
  if (!donorName) return { ok: false, error: "Nama donatur wajib diisi." };
  if (!validAmount(data.amount)) return { ok: false, error: "Nominal donasi tidak valid." };
  const fee = data.slaughterFee ?? 0;
  if (fee !== 0 && !validAmount(fee)) return { ok: false, error: "Biaya sembelih tidak valid." };
  if (!["cash", "transfer", "qris"].includes(data.method)) return { ok: false, error: "Metode tidak dikenal." };

  const tenantDb = createTenantDb(slug);
  const { db, schema } = tenantDb;

  let campaign: { id: string; title: string; campaignType: string | null } | null = null;
  if (data.campaignId) {
    if (!isUuid(data.campaignId)) return { ok: false, error: "Campaign tidak ditemukan." };
    [campaign = null] = await db.select({ id: schema.campaigns.id, title: schema.campaigns.title, campaignType: schema.campaigns.campaignType })
      .from(schema.campaigns).where(eq(schema.campaigns.id, data.campaignId)).limit(1);
    if (!campaign) return { ok: false, error: "Campaign tidak ditemukan." };
  }
  if (fee && campaign?.campaignType !== "qurban") return { ok: false, error: "Biaya sembelih hanya untuk campaign qurban." };

  // Tautkan anggota hanya bila memang terdaftar di tenant ini
  let memberId: string | null = null;
  if (data.memberId && isUuid(data.memberId)) {
    const [row] = await publicDb.select({ id: tenantMemberships.id }).from(tenantMemberships)
      .innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
      .where(and(eq(tenants.slug, slug), eq(tenantMemberships.memberId, data.memberId))).limit(1);
    if (row) memberId = data.memberId;
  }

  const name = campaign?.title ?? TYPE_NAME[data.donationType] ?? "Donasi Umum";
  return db.transaction(async (tx) => {
    const inTx = { ...tenantDb, db: tx as unknown as typeof tenantDb.db };
    const invoice = await createLinkedInvoice(inTx, {
      sourceType: "manual", sourceId: null,
      customerName: donorName, customerPhone: data.donorPhone ?? null, customerEmail: data.donorEmail ?? null,
      memberId, notes: data.donorMessage?.slice(0, 500) ?? null, createdBy: actorUserId,
      items: [
        { itemType: "donation", itemId: campaign?.id ?? null, name, description: data.isAnonymous ? "Anonim" : null, unitPrice: data.amount, quantity: 1 },
        ...(fee ? [{ itemType: "custom" as const, name: `Biaya sembelih — ${name}`, unitPrice: fee, quantity: 1 }] : []),
      ],
    });
    // Kode unik hanya berarti untuk transfer bank
    const uniqueCode = data.method === "transfer" ? invoice.uniqueCode : 0;
    await tx.update(schema.invoices)
      .set({ status: "waiting_verification", uniqueCode, updatedAt: new Date() })
      .where(eq(schema.invoices.id, invoice.invoiceId));

    const totalAmount = invoice.total + uniqueCode;
    const number = await generateFinancialNumber(inTx, "payment");
    const [payment] = await tx.insert(schema.payments).values({
      number, sourceType: "invoice", sourceId: invoice.invoiceId,
      amount: totalAmount.toFixed(2), uniqueCode: 0, method: data.method,
      bankAccountRef: data.bankAccountRef ?? null, qrisAccountRef: data.qrisAccountRef ?? null,
      status: "submitted", submittedAt: new Date(), transferDate: data.transferDate || null,
      memberId, payerName: donorName, payerPhone: normalizePhone(data.donorPhone),
      payerEmail: data.donorEmail?.trim() || null, payerBank: data.payerBank?.trim() || null,
      payerNote: data.donorMessage?.slice(0, 500) || null, proofUrl: data.proofUrl?.trim() || null,
    }).returning({ id: schema.payments.id });
    await tx.insert(schema.invoicePayments).values({ invoiceId: invoice.invoiceId, paymentId: payment.id, amount: totalAmount.toFixed(2) });

    return { ok: true as const, invoiceId: invoice.invoiceId, paymentId: payment.id, uniqueCode, totalAmount };
  });
}

/**
 * Donasi LAMA: tagihan kembarannya mungkin sudah lunas/batal dari Billing (sebelum dijaga) — jurnal sudah
 * ada di sana, jadi konfirmasi/batal dari sisi donasi ditolak. Panggil DI DALAM transaksi (mengunci tagihan).
 */
export async function assertLegacyDonationInvoiceOpen(
  tx: unknown, schema: ReturnType<typeof createTenantDb>["schema"], donationId: string,
): Promise<void> {
  const db = tx as ReturnType<typeof createTenantDb>["db"];
  const rows = await db.select({ status: schema.invoices.status }).from(schema.invoices)
    .where(and(eq(schema.invoices.sourceType, "donation"), eq(schema.invoices.sourceId, donationId))).for("update");
  if (rows.some((r) => r.status === "paid" || r.status === "cancelled"))
    throw new Error("Tagihan donasi ini sudah diproses dari Billing. Periksa di Keuangan → Billing.");
}
