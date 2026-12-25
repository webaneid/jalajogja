import { pgSchema, uuid, text, timestamp, primaryKey } from "drizzle-orm/pg-core";

// Pengumuman tenant (docs/rencana-pengumuman.md). FK ada di DDL, bukan di Drizzle (pola ADR-0003).
export const ANNOUNCEMENT_AUDIENCES = ["public", "members"] as const;
export const ANNOUNCEMENT_URGENCIES = ["normal", "urgent"] as const;
export type AnnouncementAudience = typeof ANNOUNCEMENT_AUDIENCES[number];
export type AnnouncementUrgency  = typeof ANNOUNCEMENT_URGENCIES[number];

export function createAnnouncementsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("announcements", {
    id:          uuid("id").primaryKey().defaultRandom(),
    slug:        text("slug").notNull().unique(),
    title:       text("title").notNull(),
    excerpt:     text("excerpt"),
    content:     text("content"),
    coverId:     uuid("cover_id"),
    status:      text("status",   { enum: ["draft", "published", "archived"] }).notNull().default("draft"),
    audience:    text("audience", { enum: ANNOUNCEMENT_AUDIENCES }).notNull().default("members"),
    urgency:     text("urgency",  { enum: ANNOUNCEMENT_URGENCIES }).notNull().default("normal"),
    expiresAt:   timestamp("expires_at",   { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    authorId:    uuid("author_id"),
    source:      text("source"),     // diisi modul lain (mesin pengumuman), NULL = buatan manual
    sourceId:    text("source_id"),
    linkUrl:     text("link_url"),   // path relatif tanpa prefix tenant, mis. "/program/x"
    createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export function createAnnouncementReadsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("announcement_reads", {
    announcementId: uuid("announcement_id").notNull(),
    userId:         text("user_id").notNull(),
    readAt:         timestamp("read_at", { withTimezone: true }).notNull().defaultNow(),
  }, (t) => [primaryKey({ columns: [t.announcementId, t.userId] })]);
}
