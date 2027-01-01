import { uuid, text, integer, smallint, date, jsonb, timestamp, pgSchema } from "drizzle-orm/pg-core";

// Kegiatan dan rapat untuk Laporan Tahunan (docs/rencana-laporan-tahunan.md § 7, migration 0120)
export const ACTIVITY_KINDS = ["kegiatan", "rapat"] as const;
export type ActivityKind = typeof ACTIVITY_KINDS[number];

/** Berkas laporan lengkap — di bucket privat. */
export type ActivityAttachment = { id: string; key: string; name: string; size: number; mime: string };

export function createActivitiesTable(s: ReturnType<typeof pgSchema>) {
  return s.table("activities", {
    id:           uuid("id").primaryKey().defaultRandom(),
    kind:         text("kind", { enum: ACTIVITY_KINDS }).notNull().default("kegiatan"),
    program:      smallint("program"),                 // 1–5 program pokok; wajib untuk kegiatan
    title:        text("title").notNull(),
    startDate:    date("start_date").notNull(),
    endDate:      date("end_date"),
    location:     text("location"),
    audience:     text("audience"),                    // sasaran / peserta / penerima
    participants: integer("participants"),
    result:       text("result"),                      // capaian / hasil rapat
    story:        text("story"),                       // cerita singkat
    detail:       jsonb("detail").$type<Record<string, string>>().notNull().default({}),
    photoIds:     jsonb("photo_ids").$type<string[]>().notNull().default([]),
    docUrl:       text("doc_url"),
    // Pelaksanaan program kerja (migration 0130); kosong = kegiatan biasa
    workProgramId: uuid("work_program_id"),
    // Rapat yang berasal dari Notulensi (migration 0133) — diubah hanya lewat Notulensi
    minutesId:     uuid("minutes_id"),
    outcome:       text("outcome", { enum: ["tercapai", "sebagian", "tidak"] }),
    obstacles:     text("obstacles"),
    budgetActual:  jsonb("budget_actual").$type<Record<string, number>>().notNull().default({}),
    postIds:       jsonb("post_ids").$type<string[]>().notNull().default([]),
    attachments:   jsonb("attachments").$type<ActivityAttachment[]>().notNull().default([]),
    verifiedAt:    timestamp("verified_at", { withTimezone: true }),
    verifiedName:  text("verified_name"),
    createdBy:    uuid("created_by"),
    createdAt:    timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:    timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export type ReportPlanRow = { program: number; agenda: string; plan: string; target: string; time: string; indicator: string };
export type ReportCover = { design: string; photoId?: string | null; customId?: string | null; focus?: number };
/** `category` = kunci baris pedoman IKPM ("fin.iuran", dst); rincian lama bisa belum punya. */
export type ReportFinanceRow = { label: string; amount: number; category?: string };
/** Rincian untuk lampiran keuangan; bulan berkunci "YYYY-MM". */
export type ReportFinance = {
  income: ReportFinanceRow[]; expense: ReportFinanceRow[];
  months: Record<string, { in: number; out: number }>;
};
export type ReportContent = { fields?: Record<string, string>; plans?: ReportPlanRow[]; cover?: ReportCover; finance?: ReportFinance };

export function createAnnualReportsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("annual_reports", {
    id:          uuid("id").primaryKey().defaultRandom(),
    year:        integer("year").notNull().unique(),
    periodStart: date("period_start").notNull(),
    periodEnd:   date("period_end").notNull(),
    content:     jsonb("content").$type<ReportContent>().notNull().default({}),
    createdBy:   uuid("created_by"),
    createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:   timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

// Tanda tangan digital Laporan Tahunan (migration 0134). Ada baris di report_finals = laporan final (terkunci).
export type ReportSignRole = "ketua" | "sekretaris";
/** Angka yang dibekukan untuk halaman verifikasi. filled=false: keuangan tidak diisi. */
export type ReportSummary = { filled: boolean; income: number; expense: number; closing: number };

export function createReportFinalsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("report_finals", {
    reportId:    uuid("report_id").primaryKey(),
    html:        text("html").notNull(),        // dokumen beku; kolom QR diisi saat disajikan
    paper:       text("paper").notNull(),
    filename:    text("filename").notNull(),
    summary:     jsonb("summary").$type<ReportSummary>(),
    finalizedBy: uuid("finalized_by"),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export function createReportSignaturesTable(s: ReturnType<typeof pgSchema>) {
  return s.table("report_signatures", {
    id:               uuid("id").primaryKey().defaultRandom(),
    reportId:         uuid("report_id").notNull(),
    role:             text("role").$type<ReportSignRole>().notNull(),
    memberId:         uuid("member_id").notNull(),
    name:             text("name").notNull(),
    position:         text("position").notNull(),
    token:            uuid("token").notNull().unique(),
    tokenExpiresAt:   timestamp("token_expires_at", { withTimezone: true }).notNull(),
    signedAt:         timestamp("signed_at", { withTimezone: true }),
    verificationHash: text("verification_hash").unique(),
    drawing:          text("drawing"),          // coretan: PNG base64
  });
}
