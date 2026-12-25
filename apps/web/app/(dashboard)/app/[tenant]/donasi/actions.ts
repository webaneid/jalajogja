"use server";

import { eq, and, sql, count, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createTenantDb, recordIncome, generateFinancialNumber, syncInvoicePayment, upsertSetting, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, canConfirmPayment, canDelete } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { donationAmountError, donationMinMessage } from "@/lib/donation-rules";
import { createManualDonationInvoice, type ManualDonationInput, assertLegacyDonationInvoiceOpen } from "@/lib/manual-donation.server";
import { verifySubmittedPaymentCore } from "@/lib/payment-verification.server";
import { cancelInvoiceInTx } from "@/lib/event-registration-lifecycle.server";
import { getTenantTimezone, todayInTz } from "@/lib/tenant-timezone.server";
import { resolveAccountMappingsForBilling } from "@/app/(dashboard)/app/[tenant]/finance/actions";
import { isUuid } from "@/lib/address-book";
import { CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS, type CampaignArchiveCardDesignId } from "@/lib/campaign-archive-card-designs";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

export type CampaignData = {
  slug:          string;
  title:         string;
  description?:  string | null;
  categoryId?:   string | null;
  campaignType:  "donasi" | "zakat" | "wakaf" | "qurban";
  targetAmount?:  number | null;
  defaultAmount?: number | null;
  coverId?:      string | null;
  status:        "draft" | "active" | "closed" | "archived";
  startsAt?:     Date | null;
  endsAt?:       Date | null;
  showDonorList: boolean;
  showAmount:    boolean;
  // SEO
  metaTitle?:     string | null;
  metaDesc?:      string | null;
  ogTitle?:       string | null;
  ogDescription?: string | null;
  ogImageId?:     string | null;
  twitterCard?:   "summary" | "summary_large_image" | null;
  focusKeyword?:  string | null;
  canonicalUrl?:  string | null;
  robots?:        "index,follow" | "noindex" | "noindex,nofollow";
  schemaType?:    string | null;
};

export type DonationData = ManualDonationInput;

// ─── Helper ───────────────────────────────────────────────────────────────────

function revalidateDonasi(slug: string) {
  revalidatePath(`/app/${slug}/donasi`);
  revalidatePath(`/app/${slug}/donasi/campaign`);
  revalidatePath(`/app/${slug}/donasi/transaksi`);
}


// ─── Campaign Actions ─────────────────────────────────────────────────────────

// Pre-create pattern: buat draft kosong → redirect ke edit
export async function createCampaignDraftAction(
  slug: string
): Promise<ActionResult<{ campaignId: string }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa membuat campaign." };

  const { db, schema } = createTenantDb(slug);

  const draftSlug = `campaign-${Date.now()}`;
  const [campaign] = await db
    .insert(schema.campaigns)
    .values({
      slug:          draftSlug,
      title:         "Campaign Baru",
      description:   null,
      campaignType:  "donasi",
      status:        "draft",
      showDonorList: true,
      showAmount:    true,
    })
    .returning({ id: schema.campaigns.id });

  revalidateDonasi(slug);
  return { success: true, data: { campaignId: campaign.id } };
}

export async function createCampaignAction(
  slug: string,
  data: CampaignData
): Promise<ActionResult<{ campaignId: string }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa membuat campaign." };

  if (!data.title.trim()) return { success: false, error: "Judul campaign wajib diisi." };
  if (!data.slug.trim())  return { success: false, error: "Slug campaign wajib diisi." };
  if (data.defaultAmount != null && donationAmountError(data.defaultAmount))
    return { success: false, error: `Nominal Tetap: ${donationAmountError(data.defaultAmount)}` };

  const { db, schema } = createTenantDb(slug);

  try {
    const [campaign] = await db
      .insert(schema.campaigns)
      .values({
        slug:          data.slug.trim(),
        title:         data.title.trim(),
        description:   data.description   ?? null,
        categoryId:    data.categoryId     ?? null,
        campaignType:  data.campaignType,
        targetAmount:  data.targetAmount  != null ? String(data.targetAmount)  : null,
        defaultAmount: data.defaultAmount != null ? String(data.defaultAmount) : null,
        coverId:       data.coverId        ?? null,
        status:        data.status,
        startsAt:      data.startsAt       ?? null,
        endsAt:        data.endsAt         ?? null,
        showDonorList: data.showDonorList,
        showAmount:    data.showAmount,
        metaTitle:     data.metaTitle?.trim()     || null,
        metaDesc:      data.metaDesc?.trim()      || null,
        ogTitle:       data.ogTitle?.trim()       || null,
        ogDescription: data.ogDescription?.trim() || null,
        ogImageId:     data.ogImageId             ?? null,
        twitterCard:   data.twitterCard           || "summary_large_image",
        focusKeyword:  data.focusKeyword?.trim()  || null,
        canonicalUrl:  data.canonicalUrl?.trim()  || null,
        robots:        data.robots                || "index,follow",
        schemaType:    data.schemaType            || "WebPage",
      })
      .returning({ id: schema.campaigns.id });

    revalidateDonasi(slug);
    return { success: true, data: { campaignId: campaign.id } };
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("unique"))
      return { success: false, error: "Slug sudah digunakan. Gunakan slug lain." };
    console.error("[createCampaignAction]", err);
    return { success: false, error: "Gagal membuat campaign." };
  }
}

export async function updateCampaignAction(
  slug: string,
  campaignId: string,
  data: CampaignData
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa mengubah campaign." };

  if (!data.title.trim()) return { success: false, error: "Judul campaign wajib diisi." };
  if (data.defaultAmount != null && donationAmountError(data.defaultAmount))
    return { success: false, error: `Nominal Tetap: ${donationAmountError(data.defaultAmount)}` };

  const { db, schema } = createTenantDb(slug);

  try {
    await db
      .update(schema.campaigns)
      .set({
        slug:          data.slug.trim(),
        title:         data.title.trim(),
        description:   data.description   ?? null,
        categoryId:    data.categoryId     ?? null,
        campaignType:  data.campaignType,
        targetAmount:  data.targetAmount  != null ? String(data.targetAmount)  : null,
        defaultAmount: data.defaultAmount != null ? String(data.defaultAmount) : null,
        coverId:       data.coverId        ?? null,
        status:        data.status,
        startsAt:      data.startsAt       ?? null,
        endsAt:        data.endsAt         ?? null,
        showDonorList: data.showDonorList,
        showAmount:    data.showAmount,
        metaTitle:     data.metaTitle?.trim()     || null,
        metaDesc:      data.metaDesc?.trim()      || null,
        ogTitle:       data.ogTitle?.trim()       || null,
        ogDescription: data.ogDescription?.trim() || null,
        ogImageId:     data.ogImageId             ?? null,
        twitterCard:   data.twitterCard           || "summary_large_image",
        focusKeyword:  data.focusKeyword?.trim()  || null,
        canonicalUrl:  data.canonicalUrl?.trim()  || null,
        robots:        data.robots                || "index,follow",
        schemaType:    data.schemaType            || "WebPage",
        updatedAt:     new Date(),
      })
      .where(eq(schema.campaigns.id, campaignId));

    revalidateDonasi(slug);
    revalidatePath(`/app/${slug}/donasi/campaign/${campaignId}`);
    return { success: true, data: undefined };
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("unique"))
      return { success: false, error: "Slug sudah digunakan. Gunakan slug lain." };
    console.error("[updateCampaignAction]", err);
    return { success: false, error: "Gagal menyimpan campaign." };
  }
}

// Siklus: draft → active → closed → archived → draft
export async function toggleCampaignStatusAction(
  slug: string,
  campaignId: string
): Promise<ActionResult<{ newStatus: string }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa mengubah status." };

  const { db, schema } = createTenantDb(slug);

  const [campaign] = await db
    .select({ status: schema.campaigns.status })
    .from(schema.campaigns)
    .where(eq(schema.campaigns.id, campaignId))
    .limit(1);

  if (!campaign) return { success: false, error: "Campaign tidak ditemukan." };

  const next: Record<string, string> = {
    draft:    "active",
    active:   "closed",
    closed:   "archived",
    archived: "draft",
  };
  const newStatus = next[campaign.status] ?? "draft";

  await db
    .update(schema.campaigns)
    .set({ status: newStatus as "draft" | "active" | "closed" | "archived", updatedAt: new Date() })
    .where(eq(schema.campaigns.id, campaignId));

  revalidateDonasi(slug);
  return { success: true, data: { newStatus } };
}

export async function deleteCampaignAction(
  slug: string,
  campaignId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canDelete(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa menghapus campaign." };

  if (!isUuid(campaignId)) return { success: false, error: "Campaign tidak ditemukan." };
  const { db, schema } = createTenantDb(slug);

  // Donasi lama + donasi lewat tagihan (semua status: yang belum dibayar pun masih bisa dibayar) + penyaluran
  const [[legacy], [invoiced], [paidOut]] = await Promise.all([
    db.select({ n: count() }).from(schema.donations).where(eq(schema.donations.campaignId, campaignId)),
    db.select({ n: count() }).from(schema.invoiceItems)
      .where(and(eq(schema.invoiceItems.itemType, "donation"), eq(schema.invoiceItems.itemId, campaignId))),
    db.select({ n: count() }).from(schema.disbursements)
      .where(and(eq(schema.disbursements.purposeType, "donation_payout"), eq(schema.disbursements.purposeId, campaignId))),
  ]);
  const total = Number(legacy.n) + Number(invoiced.n) + Number(paidOut.n);

  if (total > 0)
    return { success: false, error: `Campaign sudah memiliki ${total} donasi dan tidak bisa dihapus. Arsipkan saja.` };

  await db.delete(schema.campaigns).where(eq(schema.campaigns.id, campaignId));

  revalidateDonasi(slug);
  return { success: true, data: undefined };
}

// ─── Donation Actions ─────────────────────────────────────────────────────────

/**
 * Donasi yang diinput pengurus → tagihan + pembayaran menunggu konfirmasi (lib/manual-donation.server.ts).
 */
export async function createDonationAction(
  slug: string,
  data: DonationData
): Promise<ActionResult<{ invoiceId: string; uniqueCode: number; totalAmount: number }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "donasi"))) return { success: false, error: "Akses ditolak." };

  try {
    const res = await createManualDonationInvoice(slug, data, access.tenantUser.id);
    if (!res.ok) return { success: false, error: res.error };
    revalidateDonasi(slug);
    return { success: true, data: { invoiceId: res.invoiceId, uniqueCode: res.uniqueCode, totalAmount: res.totalAmount } };
  } catch (err) {
    console.error("[createDonationAction]", err);
    return { success: false, error: "Gagal mencatat donasi." };
  }
}

/** Konfirmasi tagihan donasi buatan pengurus — pengurus modul Donasi boleh, tanpa akses Keuangan. */
export async function confirmDonationInvoiceAction(slug: string, invoiceId: string): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canConfirmPayment(access.tenantUser, "donasi"))
    return { success: false, error: "Anda tidak berhak mengkonfirmasi donasi." };
  if (!isUuid(invoiceId)) return { success: false, error: "Tagihan tidak ditemukan." };

  const found = await findManualDonationInvoice(slug, invoiceId);
  if (!found) return { success: false, error: "Ini bukan donasi input pengurus. Konfirmasi dari Keuangan → Billing." };
  const { db, schema } = createTenantDb(slug);
  const [invoice] = await db.select({ total: schema.invoices.total, uniqueCode: schema.invoices.uniqueCode }).from(schema.invoices)
    .where(eq(schema.invoices.id, invoiceId)).limit(1);
  const [payment] = await db.select({ id: schema.payments.id, amount: schema.payments.amount }).from(schema.payments)
    .where(and(eq(schema.payments.sourceType, "invoice"), eq(schema.payments.sourceId, invoiceId), eq(schema.payments.status, "submitted")))
    .limit(1);
  if (!payment) return { success: false, error: "Tidak ada pembayaran yang menunggu konfirmasi." };
  // Bukti dari halaman tagihan publik boleh bernominal lain — yang begitu diperiksa di Billing
  if (Number(payment.amount) !== Number(invoice.total) + (invoice.uniqueCode ?? 0))
    return { success: false, error: "Nominal bukti berbeda dari tagihan. Periksa dan konfirmasi dari Keuangan → Billing." };

  const res = await verifySubmittedPaymentCore({
    slug, paymentId: payment.id, verifiedAmount: parseFloat(String(payment.amount)), actorUserId: access.tenantUser.id,
  });
  if (res.success) revalidateDonasi(slug);
  return res;
}

export async function cancelDonationInvoiceAction(slug: string, invoiceId: string): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canConfirmPayment(access.tenantUser, "donasi"))
    return { success: false, error: "Anda tidak berhak membatalkan donasi." };
  if (!isUuid(invoiceId) || !(await findManualDonationInvoice(slug, invoiceId)))
    return { success: false, error: "Ini bukan donasi input pengurus." };

  const { db, schema } = createTenantDb(slug);
  try {
    await db.transaction(async (tx) => {
      const [inv] = await tx.select().from(schema.invoices)
        .where(sql`${schema.invoices.id} = ${invoiceId} FOR UPDATE`).limit(1);
      if (!inv || inv.status === "paid" || inv.status === "partial" || inv.status === "cancelled")
        throw new Error("Donasi ini sudah diproses, tidak bisa dibatalkan.");
      await tx.update(schema.payments).set({ status: "cancelled", updatedAt: new Date() })
        .where(and(eq(schema.payments.sourceType, "invoice"), eq(schema.payments.sourceId, invoiceId), inArray(schema.payments.status, ["pending", "submitted"])));
      await cancelInvoiceInTx(tx, schema, inv, "Dibatalkan pengurus");
    });
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Gagal membatalkan donasi." };
  }
  revalidateDonasi(slug);
  return { success: true, data: undefined };
}

/** Tagihan `manual` yang berisi donasi (boleh + biaya sembelih). */
async function findManualDonationInvoice(slug: string, invoiceId: string) {
  const { db, schema } = createTenantDb(slug);
  const rows = await db.select({ sourceType: schema.invoices.sourceType, itemType: schema.invoiceItems.itemType, name: schema.invoiceItems.name })
    .from(schema.invoices)
    .innerJoin(schema.invoiceItems, eq(schema.invoiceItems.invoiceId, schema.invoices.id))
    .where(eq(schema.invoices.id, invoiceId));
  return rows.length > 0 && rows.every((r) => r.sourceType === "manual" && (r.itemType === "donation" || (r.itemType === "custom" && r.name.startsWith("Biaya sembelih"))))
    && rows.some((r) => r.itemType === "donation");
}

/**
 * Konfirmasi donasi LAMA (tabel donations) — satu transaksi:
 * lock pembayaran → jurnal (debit kas/bank sesuai metode, kredit Dana Titipan) → terkumpul → tagihan terkait.
 */
export async function confirmDonationAction(
  slug: string,
  paymentId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canConfirmPayment(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa mengkonfirmasi donasi." };
  if (!isUuid(paymentId)) return { success: false, error: "Data pembayaran tidak ditemukan." };

  const tenantDb = createTenantDb(slug);
  const { db, schema } = tenantDb;
  const timezone = await getTenantTimezone(tenantDb);

  try {
    await db.transaction(async (tx) => {
      const inTx = { ...tenantDb, db: tx as unknown as typeof tenantDb.db };
      const [payment] = await tx.select().from(schema.payments)
        .where(sql`${schema.payments.id} = ${paymentId} FOR UPDATE`).limit(1);
      if (!payment || payment.sourceType !== "donation") throw new Error("Data pembayaran tidak ditemukan.");
      if (payment.status !== "pending" && payment.status !== "submitted") throw new Error("Donasi ini sudah diproses.");
      const [donation] = await tx.select({ id: schema.donations.id, campaignId: schema.donations.campaignId })
        .from(schema.donations).where(eq(schema.donations.id, payment.sourceId!)).limit(1);
      if (!donation) throw new Error("Data donasi tidak ditemukan.");
      await assertLegacyDonationInvoiceOpen(tx, schema, donation.id);

      const { cashAccountId, incomeAccountId } = await resolveAccountMappingsForBilling(inTx, payment.method, "donation");
      if (!cashAccountId || !incomeAccountId)
        throw new Error("Mapping akun kas/bank atau Dana Titipan belum dikonfigurasi. Atur di Keuangan → Akun → Mapping.");

      const amount = parseFloat(String(payment.amount));
      const transaction = await recordIncome(inTx, {
        date:            todayInTz(timezone),
        description:     `Donasi masuk ${payment.number} - Dana Titipan`,
        referenceNumber: await generateFinancialNumber(inTx, "journal"),
        createdBy:       access.tenantUser.id,
        amount,
        cashAccountId,
        incomeAccountId,
      });
      await tx.update(schema.payments)
        .set({ status: "paid", confirmedBy: access.tenantUser.id, confirmedAt: new Date(), transactionId: transaction.id, updatedAt: new Date() })
        .where(eq(schema.payments.id, paymentId));
      if (donation.campaignId) {
        await tx.update(schema.campaigns)
          .set({ collectedAmount: sql`collected_amount + ${String(amount)}`, updatedAt: new Date() })
          .where(eq(schema.campaigns.id, donation.campaignId));
      }
      await syncInvoicePayment(inTx, { sourceType: "donation", sourceId: donation.id, paymentId, amount });
    });
    revalidateDonasi(slug);
    return { success: true, data: undefined };
  } catch (err) {
    console.error("[confirmDonationAction]", err);
    return { success: false, error: err instanceof Error ? err.message : "Gagal mengkonfirmasi donasi." };
  }
}

// ─── Campaign Category Actions ────────────────────────────────────────────────

export async function createCampaignCategoryAction(
  slug: string,
  data: { name: string; slug: string; metaTitle?: string | null; metaDesc?: string | null }
): Promise<ActionResult<{ categoryId: string }>> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa membuat kategori." };

  if (!data.name.trim()) return { success: false, error: "Nama kategori wajib diisi." };
  if (!data.slug.trim()) return { success: false, error: "Slug kategori wajib diisi." };

  const { db, schema } = createTenantDb(slug);

  try {
    const [cat] = await db
      .insert(schema.campaignCategories)
      .values({
        name: data.name.trim(), slug: data.slug.trim(),
        metaTitle: data.metaTitle || null, metaDesc: data.metaDesc || null,
      })
      .returning({ id: schema.campaignCategories.id });

    revalidatePath(`/app/${slug}/donasi/kategori`);
    revalidatePath(`/app/${slug}/donasi/campaign`);
    return { success: true, data: { categoryId: cat.id } };
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("unique"))
      return { success: false, error: "Slug sudah digunakan." };
    console.error("[createCampaignCategoryAction]", err);
    return { success: false, error: "Gagal membuat kategori." };
  }
}

export async function updateCampaignCategoryAction(
  slug: string,
  categoryId: string,
  data: { name: string; slug: string; metaTitle?: string | null; metaDesc?: string | null }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa mengubah kategori." };

  const { db, schema } = createTenantDb(slug);

  try {
    await db
      .update(schema.campaignCategories)
      .set({
        name: data.name.trim(), slug: data.slug.trim(),
        metaTitle: data.metaTitle || null, metaDesc: data.metaDesc || null,
      })
      .where(eq(schema.campaignCategories.id, categoryId));

    revalidatePath(`/app/${slug}/donasi/kategori`);
    return { success: true, data: undefined };
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("unique"))
      return { success: false, error: "Slug sudah digunakan." };
    console.error("[updateCampaignCategoryAction]", err);
    return { success: false, error: "Gagal memperbarui kategori." };
  }
}

export async function deleteCampaignCategoryAction(
  slug: string,
  categoryId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canDelete(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa menghapus kategori." };

  const { db, schema } = createTenantDb(slug);

  // Blokir hapus jika masih ada campaign yang pakai kategori ini
  const [{ total }] = await db
    .select({ total: count() })
    .from(schema.campaigns)
    .where(eq(schema.campaigns.categoryId, categoryId));

  if (Number(total) > 0)
    return { success: false, error: `Kategori ini digunakan oleh ${total} campaign. Pindahkan campaign terlebih dahulu.` };

  await db
    .delete(schema.campaignCategories)
    .where(eq(schema.campaignCategories.id, categoryId));

  revalidatePath(`/app/${slug}/donasi/kategori`);
  revalidatePath(`/app/${slug}/donasi/campaign`);
  return { success: true, data: undefined };
}

export async function cancelDonationAction(
  slug: string,
  donationId: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canConfirmPayment(access.tenantUser, "donasi"))
    return { success: false, error: "Hanya admin yang bisa membatalkan donasi." };
  if (!isUuid(donationId)) return { success: false, error: "Data pembayaran tidak ditemukan." };

  const { db, schema } = createTenantDb(slug);
  try {
    await db.transaction(async (tx) => {
      const [payment] = await tx.select({ id: schema.payments.id, status: schema.payments.status }).from(schema.payments)
        .where(sql`${schema.payments.sourceType} = 'donation' AND ${schema.payments.sourceId} = ${donationId} FOR UPDATE`).limit(1);
      if (!payment) throw new Error("Data pembayaran tidak ditemukan.");
      if (payment.status === "paid") throw new Error("Donasi sudah dikonfirmasi, tidak bisa dibatalkan.");
      await tx.update(schema.payments).set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(schema.payments.id, payment.id));
      const [inv] = await tx.select().from(schema.invoices)
        .where(sql`${schema.invoices.sourceType} = 'donation' AND ${schema.invoices.sourceId} = ${donationId} FOR UPDATE`).limit(1);
      if (inv?.status === "paid" || inv?.status === "partial")
        throw new Error("Tagihan donasi ini sudah dibayar lewat Billing, tidak bisa dibatalkan dari sini.");
      if (inv && inv.status !== "cancelled") await cancelInvoiceInTx(tx, schema, inv, "Donasi dibatalkan");
    });
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Gagal membatalkan donasi." };
  }
  revalidateDonasi(slug);
  return { success: true, data: undefined };
}

// ─── Pengaturan Donasi ────────────────────────────────────────────────────────

export async function saveDonationSettingsAction(
  slug: string,
  recommendedAmounts: number[]
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi")) return { success: false, error: "Akses ditolak." };

  if (recommendedAmounts.length > 4)
    return { success: false, error: "Maksimal 4 rekomendasi nominal." };
  if (recommendedAmounts.some(n => donationAmountError(n)))
    return { success: false, error: donationMinMessage };

  const tenantClient = createTenantDb(slug);
  const sorted = [...recommendedAmounts].sort((a, b) => a - b);

  await upsertSetting(tenantClient, "donation_config", "donasi", {
    recommended_amounts: sorted,
  });

  revalidateDonasi(slug);
  return { success: true };
}

// ─── Desain Kartu Arsip — docs/arsitektur-donasi.md § 14l ─────────────────────

export async function saveCampaignArchiveDesignAction(
  slug:   string,
  design: CampaignArchiveCardDesignId,
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi")) return { success: false, error: "Akses ditolak." };

  if (!CAMPAIGN_ARCHIVE_CARD_DESIGN_IDS.includes(design))
    return { success: false, error: "Pilihan desain tidak valid." };

  const tenantClient = createTenantDb(slug);
  await upsertSetting(tenantClient, "campaign_archive_design", "donasi", { design });

  revalidatePath(`/${slug}/campaign`);
  revalidateDonasi(slug);
  return { success: true };
}

// ─── Pengaturan Qurban ────────────────────────────────────────────────────────

export type QurbanConfig = {
  // Biaya administrasi penyembelihan per jenis hewan — berbeda tiap hewan
  slaughterFees: { domba: number; kambing: number; sapi: number };
};

export async function saveQurbanConfigAction(
  slug: string,
  config: QurbanConfig
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi")) return { success: false, error: "Akses ditolak." };

  const fees = [config.slaughterFees.domba, config.slaughterFees.kambing, config.slaughterFees.sapi];
  if (fees.some((f) => !Number.isInteger(f) || f < 0))
    return { success: false, error: "Biaya sembelih harus angka bulat dan tidak boleh negatif." };

  const tenantClient = createTenantDb(slug);
  await upsertSetting(tenantClient, "qurban_config", "donasi", {
    slaughter_fees: {
      domba:   config.slaughterFees.domba,
      kambing: config.slaughterFees.kambing,
      sapi:    config.slaughterFees.sapi,
    },
  });

  revalidateDonasi(slug);
  return { success: true };
}

// ─── Qurban Animals ───────────────────────────────────────────────────────────

export type QurbanAnimalInput = {
  animalType: "domba" | "kambing" | "sapi";
  price:      number;
  stock:      number;
  split:      number | null; // hanya sapi: 5 atau 7
  isActive:   boolean;
};

export async function saveQurbanAnimalsAction(
  slug: string,
  campaignId: string,
  animals: QurbanAnimalInput[]
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "donasi")) return { success: false, error: "Akses ditolak." };

  if (!isUuid(campaignId)) return { success: false, error: "Campaign tidak ditemukan." };
  for (const a of animals) {
    if (!["domba", "kambing", "sapi"].includes(a.animalType)) return { success: false, error: "Jenis hewan tidak dikenal." };
    if (!Number.isInteger(a.price) || a.price <= 0) return { success: false, error: `Harga ${a.animalType} harus angka bulat lebih dari 0.` };
    if (!Number.isInteger(a.stock) || a.stock < 0) return { success: false, error: `Stok ${a.animalType} tidak valid.` };
    if (a.animalType === "sapi" && a.split !== null && ![5, 7].includes(a.split))
      return { success: false, error: "Patungan sapi hanya boleh 5 atau 7 orang." };
  }
  if (new Set(animals.map((a) => a.animalType)).size !== animals.length)
    return { success: false, error: "Satu jenis hewan hanya boleh sekali." };

  const { db, schema } = createTenantDb(slug);
  const [campaign] = await db.select({ campaignType: schema.campaigns.campaignType }).from(schema.campaigns)
    .where(eq(schema.campaigns.id, campaignId)).limit(1);
  if (campaign?.campaignType !== "qurban") return { success: false, error: "Campaign ini bukan qurban." };

  // Baris lama diperbarui di tempat: ID-nya dipakai keranjang dan voucher
  await db.transaction(async (tx) => {
    const existing = await tx.select().from(schema.qurbanAnimals).where(eq(schema.qurbanAnimals.campaignId, campaignId));
    for (const a of animals) {
      const values = {
        price: String(a.price), stock: a.stock, isActive: a.isActive,
        split: a.animalType === "sapi" ? (a.split ?? 7) : null,
      };
      const old = existing.find((e) => e.animalType === a.animalType);
      if (old) await tx.update(schema.qurbanAnimals).set(values).where(eq(schema.qurbanAnimals.id, old.id));
      else await tx.insert(schema.qurbanAnimals).values({ campaignId, animalType: a.animalType, booked: 0, ...values });
    }
    const keep = new Set(animals.map((a) => a.animalType));
    const gone = existing.filter((e) => !keep.has(e.animalType) && e.booked === 0).map((e) => e.id);
    if (gone.length) await tx.delete(schema.qurbanAnimals).where(inArray(schema.qurbanAnimals.id, gone));
  });

  revalidateDonasi(slug);
  return { success: true };
}

