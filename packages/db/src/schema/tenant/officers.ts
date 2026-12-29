import {
  pgSchema,
  text,
  uuid,
  timestamp,
  date,
  integer,
  boolean, jsonb } from "drizzle-orm/pg-core";

// ─── Periode kepengurusan ─────────────────────────────────────────────────────
// Divisi dan pengurus menempel ke periode; akses dashboard mengikuti periode aktif (ADR-0009).

export const OFFICER_TERM_STATUSES = ["draft", "active", "closed"] as const;
export type OfficerTermStatus = typeof OFFICER_TERM_STATUSES[number];

export function createOfficerTermsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("officer_terms", {
    id:        uuid("id").primaryKey().defaultRandom(),
    name:      text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate:   date("end_date"),                  // null = belum ditentukan
    status:    text("status", { enum: OFFICER_TERM_STATUSES }).notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// ─── Staf non-anggota (ADR-0010) ──────────────────────────────────────────────
// Tidak masuk susunan/surat. Akses dashboard: users.member_id kosong.

export function createOfficerStaffTable(s: ReturnType<typeof pgSchema>) {
  return s.table("officer_staff", {
    id:              uuid("id").primaryKey().defaultRandom(),
    termId:          uuid("term_id").notNull(),       // FK → officer_terms via DDL
    authUserId:      text("auth_user_id"),            // terisi setelah undangan diterima
    memberId:        uuid("member_id"),               // staf yang dipilih dari anggota
    name:            text("name").notNull(),
    email:           text("email").notNull(),
    phone:           text("phone"),
    position:        text("position").notNull(),
    isActive:        boolean("is_active").notNull().default(true),
    accessRole:      text("access_role", { enum: ["ketua", "sekretaris", "bendahara", "custom"] }).notNull(),
    customRoleId:    uuid("custom_role_id"),
    inviteToken:     text("invite_token").unique(),
    inviteExpiresAt: timestamp("invite_expires_at", { withTimezone: true }),
    createdAt:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// ─── Divisions ────────────────────────────────────────────────────────────────

export function createDivisionsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("divisions", {
    id:          uuid("id").primaryKey().defaultRandom(),
    name:        text("name").notNull(),
    code:        text("code"),                   // singkatan: SEKR, BEND, IT, dll
    description: text("description"),
    parentId:    uuid("parent_id"),              // self-referential, FK via DDL
    termId:      uuid("term_id"),                // FK → officer_terms via DDL
    permissions: jsonb("permissions"),           // hak akses per modul (ADR-0011)
    sortOrder:   integer("sort_order").notNull().default(0),
    isActive:    boolean("is_active").notNull().default(true),
    createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// ─── Officers ─────────────────────────────────────────────────────────────────

export function createOfficersTable(s: ReturnType<typeof pgSchema>) {
  return s.table("officers", {
    id:          uuid("id").primaryKey().defaultRandom(),
    memberId:    uuid("member_id").notNull(),    // FK → public.members via DDL (cross-schema)
    divisionId:  uuid("division_id"),            // FK → divisions via DDL, nullable
    position:    text("position").notNull(),      // Ketua Umum, Sekretaris, Bendahara, dll
    periodStart: date("period_start").notNull(),
    periodEnd:   date("period_end"),             // null = masih aktif
    isActive:    boolean("is_active").notNull().default(true),
    // canSign: bisa jadi penandatangan surat resmi
    // QR Code yang di-generate berisi: nama + jabatan + divisi + hash — posisi di template bebas
    canSign:     boolean("can_sign").notNull().default(false),
    sortOrder:   integer("sort_order").notNull().default(0),
    userId:      uuid("user_id"),                // FK → tenant.users via DDL, nullable
    termId:      uuid("term_id"),                // FK → officer_terms via DDL
    // Peran dashboard untuk periode ini (riwayat tersimpan per periode); null = tanpa akses
    accessRole:  text("access_role", { enum: ["ketua", "sekretaris", "bendahara", "custom", "divisi"] }),
    customRoleId: uuid("custom_role_id"),
    createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// ─── Pengurus lama (nama saja) ────────────────────────────────────────────────
// Dokumentasi periode arsip untuk orang yang tidak terdaftar sebagai anggota. Sengaja terpisah dari
// officers: tidak ada jalur akses, tanda tangan, atau notifikasi yang membaca tabel ini.

export function createOfficerHistoryTable(s: ReturnType<typeof pgSchema>) {
  return s.table("officer_history", {
    id:        uuid("id").primaryKey().defaultRandom(),
    termId:    uuid("term_id").notNull(),              // FK → officer_terms via DDL
    name:      text("name").notNull(),
    position:  text("position").notNull(),
    photoUrl:  text("photo_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// ─── Letter Signatures ────────────────────────────────────────────────────────
// Slot-based: slot bisa di-assign sebelum officer TTD.
// signed_at + verification_hash nullable → null = sudah di-assign, belum TTD.
// signing_token = UUID untuk URL publik /sign/{token} — null jika TTD langsung dari dashboard.

export const SIGNATURE_ROLES = ["signer", "approver", "witness"] as const;
export type SignatureRole = typeof SIGNATURE_ROLES[number];

export const SIGNATURE_SLOT_SECTIONS = ["main", "witnesses"] as const;
export type SignatureSlotSection = typeof SIGNATURE_SLOT_SECTIONS[number];

export function createLetterSignaturesTable(s: ReturnType<typeof pgSchema>) {
  return s.table("letter_signatures", {
    id:               uuid("id").primaryKey().defaultRandom(),
    letterId:         uuid("letter_id").notNull(),      // FK → letters via DDL
    officerId:        uuid("officer_id").notNull(),     // FK → officers via DDL
    role:             text("role", { enum: SIGNATURE_ROLES }).notNull().default("signer"),
    // Posisi slot dalam layout TTD
    slotOrder:        integer("slot_order").notNull().default(1),
    slotSection:      text("slot_section", { enum: SIGNATURE_SLOT_SECTIONS }).notNull().default("main"),
    // Token URL publik /sign/{token} — null jika TTD langsung dari dashboard
    signingToken:            text("signing_token").unique(),
    signingTokenExpiresAt:   timestamp("signing_token_expires_at", { withTimezone: true }),
    // Null = slot sudah di-assign tapi officer belum TTD
    signedAt:         timestamp("signed_at", { withTimezone: true }),
    verificationHash: text("verification_hash").unique(),
    ipAddress:        text("ip_address"),
    createdAt:        timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export type OfficerTermsTable     = ReturnType<typeof createOfficerTermsTable>;
export type DivisionsTable        = ReturnType<typeof createDivisionsTable>;
export type OfficersTable         = ReturnType<typeof createOfficersTable>;
export type LetterSignaturesTable = ReturnType<typeof createLetterSignaturesTable>;
