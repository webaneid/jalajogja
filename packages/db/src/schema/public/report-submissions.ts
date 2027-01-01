import { pgTable, uuid, text, integer, date, timestamp, jsonb, unique } from "drizzle-orm/pg-core";

export type SubmissionSigner = { role: string; name: string; position: string; signedAt: string; hash: string };

// Laporan tahunan final yang dikirim tenant ke IKPM Pusat (ADR-0017, migration 0141). Salinan beku:
// Pusat hanya membaca tabel ini, tidak pernah schema tenant pengirim.
export const reportSubmissions = pgTable("report_submissions", {
  id:          uuid("id").primaryKey().defaultRandom(),
  tenantId:    uuid("tenant_id").notNull(),
  year:        integer("year").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd:   date("period_end").notNull(),
  html:        text("html").notNull(),
  paper:       text("paper").notNull(),
  filename:    text("filename").notNull(),
  signers:     jsonb("signers").$type<SubmissionSigner[]>().notNull(),
  sentBy:      text("sent_by").notNull(),
  sentAt:      timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.tenantId, t.year)]);
