import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Konfigurasi platform-wide (bukan per-tenant) — dikelola dari /platform/settings.
// Singleton: selalu satu baris dengan id="default" (di-seed via migration).
export const platformSettings = pgTable("platform_settings", {
  id:             text("id").primaryKey(),
  defaultLogoUrl: text("default_logo_url"),
  defaultOrgName: text("default_org_name").notNull().default("IKPM Gontor"),
  defaultColor:   text("default_color").notNull().default("#2563eb"),
  // Identitas platform Jalakarta
  brandName:       text("brand_name").notNull().default("Jalakarta"),
  brandLogoUrl:    text("brand_logo_url"),
  brandColor:      text("brand_color").notNull().default("#2563eb"),
  contactEmail:    text("contact_email"),
  contactWhatsapp: text("contact_whatsapp"), // E.164
  contactAddress:  text("contact_address"),
  // Kunci sama dengan setelan tenant (apps/web/lib/tracking-ids.ts), migration 0140
  tracking:        jsonb("tracking").$type<Record<string, string>>().notNull().default({}),
  updatedAt:      timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PlatformSettings    = typeof platformSettings.$inferSelect;
export type NewPlatformSettings = typeof platformSettings.$inferInsert;
