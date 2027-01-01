import { pgTable, uuid, text, integer, jsonb, timestamp, index } from "drizzle-orm/pg-core";

// Jejak export data anggota: siapa, kapan, kolom apa, dan versi pernyataan yang disetujui (migration 0122).
export const memberExportLogs = pgTable("member_export_logs", {
  id:               uuid("id").primaryKey().defaultRandom(),
  tenantId:         uuid("tenant_id").notNull(),   // tanpa FK: jejak bertahan walau tenant dihapus
  tenantSlug:       text("tenant_slug").notNull(),
  exportedBy:       text("exported_by").notNull(),   // id user Better Auth (text, bukan uuid)
  exporterEmail:    text("exporter_email"),
  columns:          jsonb("columns").$type<string[]>().notNull(),
  rowCount:         integer("row_count").notNull(),
  agreementVersion: text("agreement_version").notNull(),
  ip:               text("ip"),
  orgSlug:          text("org_slug"),   // filter IKPM Pusat: slug organisasi dan/atau "pc:{id}" (migration 0142)
  createdAt:        timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  tenantIdx: index("member_export_logs_tenant_idx").on(t.tenantId, t.createdAt),
}));
