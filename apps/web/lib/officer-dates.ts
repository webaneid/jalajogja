import "server-only";

// Masa jabatan (dari–sampai) menentukan apakah jabatan berlaku hari ini (ADR-0015).
import { and, gte, isNull, lte, or } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { todayWib } from "@/lib/term-dates";

export function officerInDates(schema: ReturnType<typeof createTenantDb>["schema"], day = todayWib()) {
  const o = schema.officers;
  return and(lte(o.periodStart, day), or(isNull(o.periodEnd), gte(o.periodEnd, day)))!;
}

/** Periodenya sendiri memuat hari ini — kolom status bisa belum diselaraskan. */
export function termInDates(schema: ReturnType<typeof createTenantDb>["schema"], day = todayWib()) {
  const t = schema.officerTerms;
  return and(lte(t.startDate, day), or(isNull(t.endDate), gte(t.endDate, day)))!;
}
