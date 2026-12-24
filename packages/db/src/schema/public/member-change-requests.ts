import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { members } from "./members";
import { tenants } from "./tenants";

export type MemberChangeSet = Record<string, { from: unknown; to: unknown }>;

// Perubahan data anggota oleh admin yang menunggu persetujuan / jejak pemberitahuan (migration 0100)
export const memberChangeRequests = pgTable("member_change_requests", {
  id:              uuid("id").primaryKey().defaultRandom(),
  memberId:        uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  tenantId:        uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  requestedBy:     text("requested_by").notNull(),
  requestedByName: text("requested_by_name").notNull().default(""),
  changes:         jsonb("changes").$type<MemberChangeSet>().notNull().default({}),
  status:          text("status").notNull().default("pending"),
  expiresAt:       timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt:       timestamp("decided_at", { withTimezone: true }),
});
