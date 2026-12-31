import { pgSchema } from "drizzle-orm/pg-core";
import { createUsersTable } from "./users";
import { createCustomRolesTable } from "./custom-roles";
import { createTenantInvitesTable } from "./tenant-invites";
import { createPagesTable, createPostCategoriesTable, createPostsTable, createPostAuthorsTable, createPostTagsTable, createPostTagPivotTable, createMediaTable, createContactSubmissionsTable, createLegacyUrlRedirectsTable } from "./website";
import { createActivitiesTable, createAnnualReportsTable, createReportFinalsTable, createReportSignaturesTable } from "./activities";
import { createMeetingMinutesTable, createMinutesSignaturesTable } from "./minutes";
import { createWorkProgramsTable, createWorkProgramLogsTable, createWorkProgramEvaluationsTable } from "./work-programs";
import { createAnnouncementsTable, createAnnouncementReadsTable } from "./announcements";
import { createLetterTypesTable, createLetterContactsTable, createLetterTemplatesTable, createLettersTable, createLetterNumberSequencesTable, createLetterDispositionsTable, createLetterEventsTable, createLetterConsentsTable } from "./letters";
import {
  createDivisionsTable,
  createOfficersTable,
  createOfficerTermsTable,
  createOfficerStaffTable,
  createOfficerHistoryTable,
  createLetterSignaturesTable,
} from "./officers";
import { createAccountsTable, createTransactionsTable, createTransactionEntriesTable, createBudgetsTable, createBudgetItemsTable, createPaymentsTable, createDisbursementsTable, createFinancialSequencesTable } from "./finance";
import { createProductCategoriesTable, createProductsTable, createOrdersTable, createOrderItemsTable, createProductVariationsTable } from "./shop";
import { createCampaignCategoriesTable, createCampaignsTable, createDonationsTable, createDonationSequencesTable, createQurbanAnimalsTable, createQurbanSapiGroupsTable, createQurbanParticipantsTable } from "./donations";
import {
  createEventCategoriesTable,
  createEventsTable,
  createEventTicketsTable,
  createEventRegistrationsTable,
  createEventRegistrationSequencesTable,
} from "./events";
import {
  createDocumentCategoriesTable,
  createDocumentsTable,
  createDocumentVersionsTable,
} from "./documents";
import { createSettingsTable, createMenusTable, createMenuItemsTable } from "./settings";
import { createSeoPageOverridesTable } from "./seo";
import { createMitraApplicationsTable, createMitrasTable } from "./mitra";
import { createProducersTable } from "./producers";
import { createProducerTermsTable, createProducerTermAcceptancesTable } from "./producer-terms";
import { createProducerApplicationsTable } from "./producer-applications";
import { createProducerLedgerEntriesTable, createProducerPercentHistoryTable } from "./producer-ledger";
import { createProducerBankAccountsTable, createProducerPayoutsTable, createProducerPayoutLinesTable } from "./producer-payouts";
import { createShippingOriginsTable } from "./shipping-origins";
import { createProducerShipmentBatchesTable, createProducerShipmentInvoicesTable } from "./producer-shipments";
import {
  createCartsTable,
  createCartItemsTable,
  createInvoicesTable,
  createInvoiceItemsTable,
  createInvoicePaymentsTable,
  createVouchersTable,
  createVoucherRedemptionsTable,
  createInstallmentPlansTable,
  createInstallmentSchedulesTable,
  createInvoiceShippingLinesTable,
} from "./billing";

// Cache schema objects — hindari buat ulang setiap request
const schemaCache = new Map<string, TenantSchema>();

function buildTenantSchema(slug: string) {
  const s = pgSchema(`tenant_${slug}`);
  return {
    // Role & akses dashboard per tenant
    customRoles:   createCustomRolesTable(s),
    activities:        createActivitiesTable(s),
    annualReports:     createAnnualReportsTable(s),
    reportFinals:      createReportFinalsTable(s),
    reportSignatures:  createReportSignaturesTable(s),
    meetingMinutes:    createMeetingMinutesTable(s),
    minutesSignatures: createMinutesSignaturesTable(s),
    workPrograms:      createWorkProgramsTable(s),
    workProgramLogs:   createWorkProgramLogsTable(s),
    workProgramEvaluations: createWorkProgramEvaluationsTable(s),
    announcements:     createAnnouncementsTable(s),
    announcementReads: createAnnouncementReadsTable(s),
    users:         createUsersTable(s),
    tenantInvites: createTenantInvitesTable(s),
    // Website
    pages:               createPagesTable(s),
    postCategories:      createPostCategoriesTable(s),
    postAuthors:         createPostAuthorsTable(s),
    posts:               createPostsTable(s),
    postTags:            createPostTagsTable(s),
    postTagPivot:        createPostTagPivotTable(s),
    media:               createMediaTable(s),
    contactSubmissions:  createContactSubmissionsTable(s),
    legacyUrlRedirects:  createLegacyUrlRedirectsTable(s),
    // Surat menyurat
    letterTypes:           createLetterTypesTable(s),
    letterContacts:        createLetterContactsTable(s),
    letterTemplates:       createLetterTemplatesTable(s),
    letters:               createLettersTable(s),
    letterNumberSequences: createLetterNumberSequencesTable(s),
    letterDispositions:    createLetterDispositionsTable(s),
    letterEvents:          createLetterEventsTable(s),
    letterConsents:        createLetterConsentsTable(s),
    // Pengurus & Divisi organisasi
    officerTerms:     createOfficerTermsTable(s),
    officerStaff:     createOfficerStaffTable(s),
    officerHistory:   createOfficerHistoryTable(s),
    divisions:        createDivisionsTable(s),
    officers:         createOfficersTable(s),
    letterSignatures: createLetterSignaturesTable(s),
    // Keuangan — jurnal double-entry
    accounts: createAccountsTable(s),
    transactions: createTransactionsTable(s),
    transactionEntries: createTransactionEntriesTable(s),
    budgets: createBudgetsTable(s),
    budgetItems: createBudgetItemsTable(s),
    // Universal payments & disbursements (uang masuk + keluar terpusat)
    payments: createPaymentsTable(s),
    disbursements: createDisbursementsTable(s),
    financialSequences: createFinancialSequencesTable(s),
    // Donasi
    campaignCategories:  createCampaignCategoriesTable(s),
    campaigns:           createCampaignsTable(s),
    donations:           createDonationsTable(s),
    donationSequences:   createDonationSequencesTable(s),
    qurbanAnimals:       createQurbanAnimalsTable(s),
    qurbanSapiGroups:    createQurbanSapiGroupsTable(s),
    qurbanParticipants:  createQurbanParticipantsTable(s),
    // Event
    eventCategories:              createEventCategoriesTable(s),
    events:                       createEventsTable(s),
    eventTickets:                 createEventTicketsTable(s),
    eventRegistrations:           createEventRegistrationsTable(s),
    eventRegistrationSequences:   createEventRegistrationSequencesTable(s),
    // Dokumen
    documentCategories: createDocumentCategoriesTable(s),
    documents:          createDocumentsTable(s),
    documentVersions:   createDocumentVersionsTable(s),
    // Toko
    productCategories:  createProductCategoriesTable(s),
    products:           createProductsTable(s),
    productVariations:  createProductVariationsTable(s),
    orders:             createOrdersTable(s),
    orderItems:         createOrderItemsTable(s),
    // Mitra — anggota IKPM yang berjualan di toko tenant
    mitraApplications:  createMitraApplicationsTable(s),
    mitras:             createMitrasTable(s),
    producers:          createProducersTable(s),
    producerTerms:             createProducerTermsTable(s),
    producerTermAcceptances:   createProducerTermAcceptancesTable(s),
    producerApplications:      createProducerApplicationsTable(s),
    shippingOrigins:    createShippingOriginsTable(s),
    producerShipmentBatches:  createProducerShipmentBatchesTable(s),
    producerShipmentInvoices: createProducerShipmentInvoicesTable(s),
    producerLedgerEntries:    createProducerLedgerEntriesTable(s),
    producerPercentHistory:   createProducerPercentHistoryTable(s),
    producerBankAccounts:     createProducerBankAccountsTable(s),
    producerPayouts:          createProducerPayoutsTable(s),
    producerPayoutLines:      createProducerPayoutLinesTable(s),
    // Settings & navigasi
    settings: createSettingsTable(s),
    menus: createMenusTable(s),
    menuItems: createMenuItemsTable(s),
    // SEO — override halaman tanpa "rumah" tabel (Fase 3, docs/arsitektur-seo.md § 3.3)
    seoPageOverrides: createSeoPageOverridesTable(s),
    // Billing — universal cart → invoice → payment
    carts:                  createCartsTable(s),
    cartItems:              createCartItemsTable(s),
    invoices:               createInvoicesTable(s),
    invoiceItems:           createInvoiceItemsTable(s),
    invoicePayments:        createInvoicePaymentsTable(s),
    vouchers:               createVouchersTable(s),
    voucherRedemptions:     createVoucherRedemptionsTable(s),
    installmentPlans:       createInstallmentPlansTable(s),
    installmentSchedules:   createInstallmentSchedulesTable(s),
    invoiceShippingLines:   createInvoiceShippingLinesTable(s),
  };
}

export function getTenantSchema(slug: string): TenantSchema {
  if (!schemaCache.has(slug)) {
    schemaCache.set(slug, buildTenantSchema(slug));
  }
  return schemaCache.get(slug)!;
}

export type TenantSchema = ReturnType<typeof buildTenantSchema>;

export * from "./users";
export * from "./custom-roles";
export * from "./tenant-invites";
export * from "./website";
export * from "./activities";
export * from "./minutes";
export * from "./work-programs";
export * from "./announcements";
export * from "./letters";
export * from "./officers";
export * from "./finance";
export * from "./shop";
export * from "./donations";
export * from "./events";
export * from "./documents";
export * from "./settings";
export * from "./billing";
export * from "./mitra";
export * from "./producers";
export * from "./producer-terms";
export * from "./producer-applications";
export * from "./producer-ledger";
export * from "./producer-payouts";
export * from "./shipping-origins";
export * from "./producer-shipments";
export * from "./seo";
