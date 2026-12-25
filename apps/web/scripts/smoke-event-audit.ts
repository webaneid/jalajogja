// Regresi audit modul Event (docs/audit-event-2026-12.md). Hanya untuk DB LOKAL.
//   SMOKE_I_KNOW=1 bun run --preload ./scripts/stub-server-only.ts scripts/smoke-event-audit.ts
// @ts-ignore -- tipe "bun:test" tidak dipasang; skrip ini hanya dijalankan oleh Bun
import { mock } from "bun:test";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { allowedLogoUrl, escapeHtml } from "../lib/certificate-safety";

if (process.env.SMOKE_I_KNOW !== "1" || !/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  console.error("Tolak: hanya DB lokal dengan SMOKE_I_KNOW=1"); process.exit(1);
}
let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); };

check("escape HTML", escapeHtml(`<img src=x onerror="a">`) === "&lt;img src=x onerror=&quot;a&quot;&gt;");
const store = "http://localhost:9000";
check("logo dari penyimpanan sendiri boleh", !!allowedLogoUrl("http://localhost:9000/tenant-x/logo.png", store));
check("logo https domain publik boleh", !!allowedLogoUrl("https://cdn.contoh.org/logo.png", store));
for (const bad of ["http://127.0.0.1:3002/", "https://169.254.169.254/x", "https://localhost/x", "https://[::1]/x",
  "https://2130706433/x", "https://gowa.internal/x", "http://contoh.org/logo.png", "file:///etc/passwd", "data:text/html,a"]) {
  check(`logo ditolak: ${bad}`, allowedLogoUrl(bad, store) === null);
}

// E1 — event baru menyimpan pengaman tiket
mock.module("@/lib/tenant", () => ({ getTenantAccess: async () => ({ userId: null, tenantUser: { role: "owner" } }) }));
mock.module("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }));
const { createEventAction } = await import("../app/(dashboard)/app/[tenant]/event/actions");
const slug = "forcreator";
const res = await createEventAction(slug, {
  title: "Uji Audit", slug: `uji-audit-${Date.now()}`, eventType: "offline", status: "draft",
  showAttendeeList: false, showTicketCount: true, requireApproval: false, showDonationPrompt: false,
  enableCustomForm: false, customFormFields: [], showAttendeeStats: false, attendeeStatsBy: [],
  tickets: [{ name: "Khusus", price: 0, isActive: true, sortOrder: 0, requiresMembership: true, requiresRegistration: true }],
});
check("event uji dibuat", res.success);
if (res.success) {
  const { db, schema } = createTenantDb(slug);
  const [t] = await db.select().from(schema.eventTickets).where(eq(schema.eventTickets.eventId, res.data.eventId));
  check("E1 requiresMembership tersimpan", t?.requiresMembership === true);
  check("E1 requiresRegistration tersimpan", t?.requiresRegistration === true);
  await db.delete(schema.eventTickets).where(eq(schema.eventTickets.eventId, res.data.eventId));
  await db.delete(schema.events).where(eq(schema.events.id, res.data.eventId));
}
console.log(failed ? `GAGAL: ${failed}` : "LULUS");
process.exit(failed ? 1 : 0);
