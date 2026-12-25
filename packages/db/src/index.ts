// Public schema db instance
export { db, type PublicDb } from "./client";

// Tenant db factory
export { createTenantDb, clearTenantCache, type TenantDb } from "./tenant-client";

// Semua schema (public + tenant types & constants)
export * from "./schema";

// Tenant schema provisioning
export { createTenantSchemaInDb } from "./helpers/create-tenant-schema";

// Finance helpers
export {
  recordJournal,
  recordExpense,
  recordIncome,
  recordIncomeSplit,
  recordTransfer,
  generateFinancialNumber,
  getNextLetterNumber,
} from "./helpers/finance";

// Member number generator (global sequence)
export { generateMemberNumber } from "./helpers/member-number";

// Settings helpers (tenant key-value config store)
export {
  getSettings,
  getSetting,
  upsertSetting,
  upsertSettings,
  deleteSetting,
} from "./helpers/settings";

// Billing helpers — buat + sync invoice dari modul mana saja
export {
  createLinkedInvoice,
  syncInvoicePayment,
  generateUniqueCode,
  generateInstallmentScheduleCode,
  settleInstallmentSchedules,
  findEligibleInstallmentPlan,
  type LinkedInvoiceItem,
  type CreateLinkedInvoiceInput,
  type EligibleInstallmentPlan,
} from "./helpers/billing";

// Voucher helpers — Diskon & Voucher Fase 1, lihat docs/arsitektur-voucher.md
export {
  findVoucherByCode,
  countCustomerRedemptions,
  computeVoucherDiscount,
  loadProducerSharePercents,
  type ResolvedCartItemForVoucher,
  type VoucherRow,
  type VoucherApplicationResult,
} from "./helpers/voucher";

// Resolusi cart item "product" — tangani baik products.id (simple) maupun
// product_variations.id (variable) secara konsisten. Lihat file untuk root cause bug yang
// ditutup (voucher tidak match utk produk bervariasi + celah eksklusi mitra).
export {
  resolveProductCartItem,
  type ResolvedProductCartItem,
} from "./helpers/resolve-product-item";
export * from "./helpers/product-price";
export * from "./helpers/product-orderable";

// Stok produk — SATU-SATUNYA tempat baca/ubah products.stock / product_variations.stock dari
// alur cart→invoice. Lihat docs/arsitektur-stok.md untuk desain lengkap.
export {
  getAvailableStock,
  getReservedQuantities,
  checkStockAvailability,
  decrementStockForInvoiceItems,
  restoreStockForInvoiceItems,
  getProductInvoiceItems,
  getVariableProductStockTotals,
  type StockLineItem,
} from "./helpers/stock";

// Timezone tenant — satu sumber kebenaran untuk Event, Invoice/Billing, cron. Lihat
// packages/db/src/helpers/tenant-timezone.ts untuk penjelasan kenapa ditempatkan di sini
// (bukan apps/web/lib) — createLinkedInvoice juga memakainya.
export {
  getTenantTimezone,
  tzLabel,
  todayInTz,
  anchorTodayUtc,
  localDatetimeToUtcIso,
  utcIsoToLocalDatetime,
  formatInTz,
} from "./helpers/tenant-timezone";

// Identity resolution — lookup profile/member dari phone/email/session
export {
  resolveIdentity,
  type ResolvedIdentity,
} from "./helpers/resolve-identity";

// Checkout contact auto-isi — lookup nama/email/alamat dari nomor HP (member/profile/riwayat
// tamu tenant ini), murni kemudahan transaksi, BUKAN klaim keanggotaan. WAJIB dipanggil di
// belakang gate OTP. Lihat docs/arsitektur-billing.md § 16.
export {
  resolveCheckoutContact,
  composeAddress,
  type CheckoutContactMatch,
} from "./helpers/resolve-checkout-contact";

// Member tenant membership auto-sync (PC IKPM Cabang & Marhalah)
export { syncAutoTenantMemberships } from "./helpers/member-sync";

// Enkripsi at-rest untuk PII paling sensitif (NIK, dst). Lihat komentar di
// helpers/pii-crypto.ts untuk batasan (tidak bisa dipakai untuk ILIKE/substring
// search — pakai hashPiiForLookup() untuk exact-match).
export { encryptPii, decryptPii, hashPiiForLookup } from "./helpers/pii-crypto";

export {
  computeLineCredit, loadShipmentCredit, completeProducerShipment, sweepProducerSettlements,
  getProducerBalance, listProducerShipments, AUTO_COMPLETE_DAYS,
  type ShipmentCredit, type ShipmentCreditLine, type ProducerBalance, type CompleteResult,
} from "./helpers/producer-ledger";
export { BANKS, BANK_CODES, bankNameOf, guessBankCode } from "./helpers/banks";
export { resolveProducerAccounts, systemActorUserId, postJournalTx, journalDate } from "./helpers/producer-accounting";
export {
  DEFAULT_PAYOUT_SETTINGS, MAX_TRANSFER_FEE, BANK_CHANGE_DELAY_HOURS, sanitizePayoutSettings, getPayoutSettings, savePayoutSettings, suggestTransferFee,
  validateBankInput, getBankAccounts, setProducerBankAccount, computeEligible, requestPayout, cancelPayoutByProducer, approvePayout, rejectPayout,
  markPayoutPaid, getProducerDebt, recordProducerRefund, recordDebtRepayment, setShipmentHold, listPayouts, getPayoutWithLines, listHeldShipments,
  type PayoutSettings, type EligibleSummary, type EligibleLine, type BankAccountRow,
} from "./helpers/producer-payout";
