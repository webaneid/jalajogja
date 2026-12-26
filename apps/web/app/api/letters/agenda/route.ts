export const dynamic = "force-dynamic";
// GET /api/letters/agenda?slug=&year= — buku agenda surat masuk (CSV).
import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { createTenantDb, db, members } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { getSuratScope } from "@/lib/permissions";
import { visibleLetters } from "@/lib/letter-access.server";

// Sel yang diawali = + - @ dibaca sebagai rumus oleh spreadsheet
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  const year = Number(req.nextUrl.searchParams.get("year")) || new Date().getFullYear();
  const access = slug ? await getTenantAccess(slug) : null;
  if (!slug || !access || getSuratScope(access.tenantUser) === "none") {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }
  const tenant = createTenantDb(slug);
  const { letters, letterDispositions: ld } = tenant.schema;
  const received = sql`COALESCE(${letters.receivedDate}, ${letters.letterDate})`;
  const rows = await tenant.db.select().from(letters)
    .where(and(eq(letters.type, "incoming"), sql`EXTRACT(YEAR FROM ${received}) = ${year}`, visibleLetters(tenant, access)))
    .orderBy(asc(received), asc(letters.agendaNumber));

  const disp = rows.length
    ? await tenant.db.select().from(ld).where(inArray(ld.letterId, rows.map((r) => r.id)))
    : [];
  const names = new Map(disp.length
    ? (await db.select({ id: members.id, name: members.name }).from(members).where(inArray(members.id, disp.map((d) => d.memberId))))
      .map((m) => [m.id, m.name])
    : []);

  const csv = [
    ["No. Agenda", "Tanggal Terima", "Tanggal Surat", "Nomor Surat", "Pengirim", "Perihal", "Disposisi"],
    ...rows.map((r) => [
      r.agendaNumber, r.receivedDate ?? r.letterDate, r.letterDate, r.letterNumber, r.sender, r.subject,
      disp.filter((d) => d.letterId === r.id)
        .map((d) => `${names.get(d.memberId) ?? "?"} (${d.kind === "tindak_lanjut" ? (d.doneAt ? "selesai" : "tindak lanjut") : "tahu"})`).join("; "),
    ]),
  ].map((r) => r.map(cell).join(",")).join("\r\n");

  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="agenda-surat-masuk-${year}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
