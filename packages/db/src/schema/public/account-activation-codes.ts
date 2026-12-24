import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { members } from "./members";

// Kode aktivasi / reset akun anggota — satu kode aktif per anggota (migration 0099, ADR-0006)
export const accountActivationCodes = pgTable("account_activation_codes", {
  memberId:  uuid("member_id").primaryKey().references(() => members.id, { onDelete: "cascade" }),
  codeHash:  text("code_hash").notNull(),
  linkId:    uuid("link_id").notNull().unique(),
  userAtIssue: text("user_at_issue"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts:  integer("attempts").notNull().default(0),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
