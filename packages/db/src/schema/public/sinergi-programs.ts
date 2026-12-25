import { pgTable, uuid, text, integer, date, timestamp, primaryKey, jsonb } from "drizzle-orm/pg-core";

export type ProgramSeo = {
  metaTitle?: string; metaDesc?: string; focusKeyword?: string; ogTitle?: string; ogDescription?: string;
  ogImageId?: string | null; twitterCard?: "summary" | "summary_large_image";
  canonicalUrl?: string; robots?: "index,follow" | "noindex" | "noindex,nofollow";
};

// Program Sinergi (docs/rencana-program-sinergi.md). FK dan unique ada di migration 0112.
export const sinergiPrograms = pgTable("sinergi_programs", {
  id:          uuid("id").primaryKey().defaultRandom(),
  tenantId:    uuid("tenant_id").notNull(),
  slug:        text("slug").notNull(),
  title:       text("title").notNull(),
  excerpt:     text("excerpt"),
  content:     text("content"),
  coverId:     uuid("cover_id"),
  seo:         jsonb("seo").$type<ProgramSeo>().notNull().default({}),
  status:      text("status", { enum: ["draft", "published", "archived"] }).notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sinergiProgramCategories = pgTable("sinergi_program_categories", {
  id:        uuid("id").primaryKey().defaultRandom(),
  programId: uuid("program_id").notNull(),
  name:      text("name").notNull(),
  sort:      integer("sort").notNull().default(0),
});

export const sinergiProgramListings = pgTable("sinergi_program_listings", {
  id:          uuid("id").primaryKey().defaultRandom(),
  programId:   uuid("program_id").notNull(),
  categoryId:  uuid("category_id").notNull(),
  businessId:  uuid("business_id").notNull(),
  memberId:    uuid("member_id").notNull(),
  offer:       text("offer").notNull(),
  status:      text("status", { enum: ["pending", "approved", "hidden"] }).notNull().default("pending"),
  filledBy:    text("filled_by", { enum: ["member", "admin"] }).notNull(),
  waConsentAt: timestamp("wa_consent_at", { withTimezone: true }),
  waConsentNumber: text("wa_consent_number"),
  approvedAt:  timestamp("approved_at", { withTimezone: true }),
  createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sinergiProgramInquiries = pgTable("sinergi_program_inquiries", {
  id:         uuid("id").primaryKey().defaultRandom(),
  programId:  uuid("program_id").notNull(),
  categoryId: uuid("category_id"),
  name:       text("name").notNull(),
  whatsapp:   text("whatsapp").notNull(),
  message:    text("message").notNull(),
  createdAt:  timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sinergiProgramClicks = pgTable("sinergi_program_clicks", {
  listingId: uuid("listing_id").notNull(),
  day:       date("day").notNull(),
  total:     integer("total").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.listingId, t.day] })]);
