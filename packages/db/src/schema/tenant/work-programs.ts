import { pgSchema, uuid, text, integer, smallint, jsonb, timestamp, date } from "drizzle-orm/pg-core";

// Program Kerja per divisi per periode (docs/rencana-program-kerja.md, migration 0128)
export const WORK_PROGRAM_STATUSES = ["draft", "submitted", "approved"] as const;
export type WorkProgramStatus = typeof WORK_PROGRAM_STATUSES[number];
export const WORK_PROGRAM_PRIORITIES = ["tinggi", "sedang", "rendah"] as const;
export type WorkProgramPriority = typeof WORK_PROGRAM_PRIORITIES[number];

export function createWorkProgramsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("work_programs", {
    id:           uuid("id").primaryKey().defaultRandom(),
    termId:       uuid("term_id").notNull(),            // FK → officer_terms via DDL
    divisionId:   uuid("division_id"),                  // null = Pengurus Harian
    program:      smallint("program").notNull(),        // 1–5 Program Pokok
    year:         integer("year"),                      // null = satu periode
    title:        text("title").notNull(),
    priority:     text("priority", { enum: WORK_PROGRAM_PRIORITIES }).notNull().default("sedang"),
    background:   text("background"),                   // JSON Tiptap
    objective:    text("objective").notNull(),
    audience:     text("audience").notNull(),
    target:       text("target").notNull(),
    steps:        text("steps"),                        // JSON Tiptap
    startMonth:   text("start_month").notNull(),        // YYYY-MM
    endMonth:     text("end_month").notNull(),
    timeNote:     text("time_note"),
    frequency:    integer("frequency").notNull().default(1),
    location:     text("location"),
    picOfficerId: uuid("pic_officer_id"),
    picText:      text("pic_text"),
    budget:       jsonb("budget").$type<Record<string, number>>().notNull().default({}),
    risks:        text("risks"),
    notes:        text("notes"),
    status:       text("status", { enum: WORK_PROGRAM_STATUSES }).notNull().default("draft"),
    stateOverride: text("state_override", { enum: ["ditunda", "dibatalkan"] }),
    createdBy:    uuid("created_by"),
    createdAt:    timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt:    timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export const WORK_PROGRAM_ACTIONS = ["submit", "approve", "return", "reopen", "postpone", "cancel", "resume"] as const;
export type WorkProgramAction = typeof WORK_PROGRAM_ACTIONS[number];

export function createWorkProgramLogsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("work_program_logs", {
    id:        uuid("id").primaryKey().defaultRandom(),
    programId: uuid("program_id").notNull(),             // FK → work_programs via DDL
    action:    text("action", { enum: WORK_PROGRAM_ACTIONS }).notNull(),
    note:      text("note"),
    actorId:   uuid("actor_id"),
    actorName: text("actor_name").notNull(),             // disimpan saat kejadian
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  });
}

export function createWorkProgramEvaluationsTable(s: ReturnType<typeof pgSchema>) {
  return s.table("work_program_evaluations", {
    id:          uuid("id").primaryKey().defaultRandom(),
    programId:   uuid("program_id").notNull(),          // FK → work_programs via DDL
    meetingDate: date("meeting_date").notNull(),
    note:        text("note").notNull(),
    followUp:    text("follow_up"),
    actorId:     uuid("actor_id"),
    actorName:   text("actor_name").notNull(),
    createdAt:   timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  });
}
