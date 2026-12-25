import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Catatan pelepasan akun anggota — docs/arsitektur-login-google.md § 9. Tanpa FK: harus awet.
export const memberAccountUnlinks = pgTable("member_account_unlinks", {
  id:             uuid("id").primaryKey().defaultRandom(),
  memberId:       uuid("member_id").notNull(),
  oldUserId:      text("old_user_id").notNull(),
  oldEmail:       text("old_email"),
  newEmail:       text("new_email"),
  oldPhone:       text("old_phone"),
  oldWhatsapp:    text("old_whatsapp"),
  accountDeleted: boolean("account_deleted").notNull(),
  actorType:      text("actor_type", { enum: ["platform", "tenant"] }).notNull(),
  actorId:        text("actor_id").notNull(),
  tenantId:       uuid("tenant_id"),
  reason:         text("reason").notNull(),
  createdAt:      timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
