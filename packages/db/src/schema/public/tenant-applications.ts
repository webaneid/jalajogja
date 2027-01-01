import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const APPLICATION_STATUSES = ["menunggu", "perbaikan", "diproses", "ditolak", "disetujui"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

const at = (name: string) => timestamp(name, { withTimezone: true });

// Pengajuan organisasi dari jalakarta.com — docs/rencana-pendaftaran-tenant.md (migration 0139)
export const tenantApplications = pgTable("tenant_applications", {
  id:             uuid("id").primaryKey().defaultRandom(),
  userId:         text("user_id").notNull(),
  type:           text("type", { enum: ["cabang", "forum", "marhalah"] }).notNull(),
  name:           text("name").notNull(),
  slug:           text("slug").notNull(),
  refCabangId:    uuid("ref_cabang_id"),
  marhalahYear:   integer("marhalah_year"),
  marhalahPeriod: text("marhalah_period", { enum: ["awal", "akhir"] }),
  position:       text("position").notNull(),
  stambuk:        text("stambuk"),
  domain:         text("domain"),
  note:           text("note"),
  fileKey:        text("file_key"),
  fileMime:       text("file_mime"),
  fileName:       text("file_name"),
  status:         text("status", { enum: APPLICATION_STATUSES }).notNull().default("menunggu"),
  reviewNote:     text("review_note"),
  reviewedBy:     text("reviewed_by"),
  reviewedAt:     at("reviewed_at"),
  tenantId:       uuid("tenant_id"),
  createdAt:      at("created_at").notNull().defaultNow(),
  updatedAt:      at("updated_at").notNull().defaultNow(),
});

export const termsAcceptances = pgTable("terms_acceptances", {
  id:         uuid("id").primaryKey().defaultRandom(),
  userId:     text("user_id").notNull(),
  version:    text("version").notNull(),
  context:    text("context").notNull(),
  acceptedAt: at("accepted_at").notNull().defaultNow(),
});
