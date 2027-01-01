// Notulensi rapat (docs/rencana-notulensi.md § 5). Migration 0133.
import { pgSchema, uuid, text, date, jsonb, timestamp } from "drizzle-orm/pg-core";

export const ATTENDANCE = ["hadir", "izin", "absen"] as const;
export type Attendance = (typeof ATTENDANCE)[number];

// Nama & keterangan adalah salinan saat disimpan — notulen lama tidak berubah bila data orang berubah
export type MinutesAttendee = { kind: "member" | "contact"; id: string; name: string; note: string; status: Attendance };
export type MinutesTask = { task: string; pic: string; due: string };
export type MinutesAgenda = { title: string; discussion: string; decisions: string; tasks: MinutesTask[] };

export function createMeetingMinutesTable(s: ReturnType<typeof pgSchema>) {
  return s.table("meeting_minutes", {
    id:              uuid("id").primaryKey().defaultRandom(),
    title:           text("title").notNull(),
    meetingType:     text("meeting_type").notNull(),
    meetingDate:     date("meeting_date").notNull(),
    startTime:       text("start_time"),                 // "HH:MM"
    endTime:         text("end_time"),
    location:        text("location"),
    audience:        text("audience"),                   // ringkasan peserta untuk tabel Laporan Tahunan
    leaderOfficerId: uuid("leader_officer_id"),          // penanda tangan "pimpinan rapat"
    leaderName:      text("leader_name").notNull(),
    leaderPosition:  text("leader_position").notNull(),
    notulisUserId:   uuid("notulis_user_id"),            // tenant.users
    notulisName:     text("notulis_name").notNull(),
    attendees:       jsonb("attendees").$type<MinutesAttendee[]>().notNull().default([]),
    agendas:         jsonb("agendas").$type<MinutesAgenda[]>().notNull().default([]),
    nextMeeting:     text("next_meeting"),
    story:           text("story"),
    photoIds:        jsonb("photo_ids").$type<string[]>().notNull().default([]),
    docUrl:          text("doc_url"),
    shareToken:      uuid("share_token").unique(),       // tautan baca tanpa masuk
    docFonts:        jsonb("doc_fonts"),                 // font saat ditandatangani {heading, body}
    createdAt:       timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:       timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export type MinutesSignRole = "leader" | "notulis";

// Tanda tangan digital notulen: satu baris per peran; tautan = token, verifikasi = hash
export function createMinutesSignaturesTable(s: ReturnType<typeof pgSchema>) {
  return s.table("minutes_signatures", {
    id:               uuid("id").primaryKey().defaultRandom(),
    minutesId:        uuid("minutes_id").notNull(),
    role:             text("role").$type<MinutesSignRole>().notNull(),
    token:            uuid("token").notNull().unique(),
    tokenExpiresAt:   timestamp("token_expires_at", { withTimezone: true }).notNull(),
    signedAt:         timestamp("signed_at", { withTimezone: true }),
    verificationHash: text("verification_hash").unique(),
  });
}
