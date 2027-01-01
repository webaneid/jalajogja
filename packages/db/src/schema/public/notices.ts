import { boolean, date, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

// Notifikasi dashboard: pengumuman platform / IKPM Pusat dan kabar otomatis (migration 0143).
export const notices = pgTable("notices", {
  id:             uuid("id").primaryKey().defaultRandom(),
  senderTenantId: uuid("sender_tenant_id").references(() => tenants.id, { onDelete: "cascade" }), // null = platform
  senderName:     text("sender_name").notNull(),
  audience:       text("audience").$type<"all" | "types" | "tenants">().notNull(),
  targets:        jsonb("targets").$type<string[]>().notNull().default([]),
  title:          text("title").notNull(),
  body:           text("body").notNull().default(""),
  link:           text("link"),   // hanya kabar otomatis; relatif terhadap /app/{slug}/
  module:         text("module"), // hanya untuk yang punya akses modul ini
  important:      boolean("important").notNull().default(false),
  expiresOn:      date("expires_on"),
  source:         text("source").unique(),
  createdAt:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const noticeReads = pgTable("notice_reads", {
  noticeId: uuid("notice_id").notNull().references(() => notices.id, { onDelete: "cascade" }),
  userId:   text("user_id").notNull(),
  readAt:   timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.noticeId, t.userId] })]);
