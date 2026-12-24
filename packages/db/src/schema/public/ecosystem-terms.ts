import { pgTable, uuid, text, jsonb, timestamp } from "drizzle-orm/pg-core";

// Kamus istilah sinergi: satu nama untuk "menawarkan" maupun "membutuhkan".
// Unik tanpa beda huruf besar/kecil (index lower(name) di migration 0101).
export const ecosystemTerms = pgTable("ecosystem_terms", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  groupName: text("group_name").notNull().default("Lainnya"),
  synonyms: jsonb("synonyms").$type<string[]>().notNull().default([]),
  status: text("status", { enum: ["resmi", "usulan"] }).notNull().default("usulan"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
