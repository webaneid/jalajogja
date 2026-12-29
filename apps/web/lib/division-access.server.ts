import "server-only";

// Hak akses peran "divisi": gabungan divisi aktif tempat orang itu menjabat di periode aktif (ADR-0011).
import { and, eq } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { mergePermissions } from "@/lib/permissions";
import { officerInDates, termInDates } from "@/lib/officer-dates";

export async function divisionPermissions({ db: tdb, schema }: ReturnType<typeof createTenantDb>, memberId: string | null) {
  if (!memberId) return {};
  const rows = await tdb.select({ permissions: schema.divisions.permissions }).from(schema.officers)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officers.termId))
    .innerJoin(schema.divisions, eq(schema.divisions.id, schema.officers.divisionId))
    .where(and(
      eq(schema.officers.memberId, memberId), eq(schema.officers.isActive, true), officerInDates(schema), termInDates(schema), eq(schema.officers.accessRole, "divisi"),
      eq(schema.officerTerms.status, "active"), eq(schema.divisions.isActive, true),
    ));
  return mergePermissions(rows.map((r) => r.permissions));
}
