// Smoke pengaturan masa kepengurusan — HANYA DB lokal; nilai lama dikembalikan.
// Jalankan di apps/web: bun run scripts/smoke-officer-term-setting.ts
import { and, eq } from "drizzle-orm";
import { db, tenants, createTenantDb, getSetting, upsertSetting } from "@jalajogja/db";
import { parseTermYears, TERM_YEARS_KEY } from "../lib/officer-term";
import { canManageMembership, canManageUsers } from "../lib/permissions";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk database lokal.");

let failed = 0;
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok" : "GAGAL"}  ${label}`); if (!ok) failed++; };
const user = (role: string) => ({ role, customRole: null });

check(["owner", "ketua", "sekretaris"].every((r) => canManageMembership(user(r))), "owner/ketua/sekretaris boleh mengatur masa");
check(!canManageMembership(user("bendahara")) && !canManageMembership(user("custom")), "bendahara/kustom ditolak");
check(!canManageUsers(user("sekretaris")) && !canManageUsers(user("bendahara")), "Role Kustom tetap hanya owner/ketua");
check([0, 11, 1.5, "2", null].every((v) => parseTermYears(v) === null) && parseTermYears(2) === 2, "nilai di luar 1–10 ditolak");

const [tenant] = await db.select().from(tenants).limit(1);
const tdb = createTenantDb(tenant!.slug);
const before = await getSetting(tdb, TERM_YEARS_KEY, "general");
await upsertSetting(tdb, TERM_YEARS_KEY, "general", 4);
await upsertSetting(tdb, TERM_YEARS_KEY, "general", 2);
check(parseTermYears(await getSetting(tdb, TERM_YEARS_KEY, "general")) === 2, "tersimpan dan diperbarui (satu baris)");
if (before === null) await tdb.db.delete(tdb.schema.settings).where(and(eq(tdb.schema.settings.key, TERM_YEARS_KEY), eq(tdb.schema.settings.group, "general")));
else await upsertSetting(tdb, TERM_YEARS_KEY, "general", before);

console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
