import { pgTable, uuid, jsonb, timestamp } from "drizzle-orm/pg-core";
import { members } from "./members";

// Kebutuhan pribadi anggota (tidak terikat usaha/profesi/pesantren) — modul Sinergi.
export const memberNeeds = pgTable("member_needs", {
  memberId: uuid("member_id").primaryKey().references(() => members.id, { onDelete: "cascade" }),
  neededTags: jsonb("needed_tags").$type<string[]>().notNull().default([]),
  hiddenRules: jsonb("hidden_rules").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
