import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { members } from "./members";

// Kunci edit data anggota — satu baris per anggota (migration 0098)
export const memberEditLocks = pgTable("member_edit_locks", {
  memberId:       uuid("member_id").primaryKey().references(() => members.id, { onDelete: "cascade" }),
  token:          text("token").notNull(),
  userId:         text("user_id").notNull(),
  holderName:     text("holder_name").notNull().default(""),
  holderTenantId: uuid("holder_tenant_id"),
  expiresAt:      timestamp("expires_at", { withTimezone: true }).notNull(),
  version:        integer("version").notNull().default(0),
  savedToken:     text("saved_token"),
});
