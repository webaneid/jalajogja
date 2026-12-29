// Smoke pengurus lama + tahun berdiri — HANYA DB lokal. Membuat tenant "smokehistory" lalu menghapusnya.
// Jalankan di apps/web: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-officer-history.ts
import { sql } from "drizzle-orm";
import { db, tenants, createTenantDb, createTenantSchemaInDb, getSetting } from "@jalajogja/db";
import { createTerm, syncTerms } from "../lib/officer-term.server";
import { deleteHistory, listHistory, saveFoundedYear, saveHistory } from "../lib/officer-history.server";
import { FOUNDED_YEAR_KEY, leadersOf } from "../lib/officer-history";
import type { TenantUserForPermission as TenantUser } from "../lib/permissions";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk database lokal.");

const SLUG = "smokehistory";
let failed = 0;
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok" : "GAGAL"}  ${label}`); if (!ok) failed++; };
const actor = (role: string) => ({ id: crypto.randomUUID(), role, memberId: null, customRoleId: null }) as unknown as TenantUser;
let tenantId = "";

try {
  const [t] = await db.insert(tenants).values({ slug: SLUG, name: "Smoke History" }).returning({ id: tenants.id });
  tenantId = t!.id;
  await createTenantSchemaInDb(db as never, SLUG);
  const td = createTenantDb(SLUG);
  const old = await createTerm(td, { name: "Lama", startDate: "2014-01-01", endDate: "2019-12-31" });
  const now = await createTerm(td, { name: "Kini", startDate: "2020-01-01", endDate: "2099-12-31" });
  await syncTerms(SLUG);
  const sek = actor("sekretaris");
  const entry = { termId: old, name: "Almarhum Fulan", position: "Ketua Umum", photoUrl: null, sortOrder: 0 };

  check(!(await saveHistory(SLUG, actor("bendahara"), entry)).success, "bukan pengelola ditolak menambah");
  check((await saveHistory(SLUG, sek, entry)).success, "pengelola mencatat di arsip");
  check(!(await saveHistory(SLUG, sek, { ...entry, termId: now })).success, "periode berjalan: nama saja ditolak");
  check(!(await saveHistory(SLUG, sek, { ...entry, photoUrl: "javascript:alert(1)" })).success, "alamat foto berbahaya ditolak");
  check(!(await saveHistory(SLUG, sek, { ...entry, name: " " })).success, "nama kosong ditolak");
  const [row] = await listHistory(SLUG, old);
  check((await listHistory(SLUG, old)).length === 1 && row!.name === "Almarhum Fulan", "tersimpan satu baris");
  check(!(await deleteHistory(SLUG, actor("bendahara"), row!.id)).success, "bukan pengelola ditolak menghapus");
  check((await saveHistory(SLUG, sek, { ...entry, id: row!.id, name: "Fulan bin Fulan" })).success && (await listHistory(SLUG, old))[0]!.name === "Fulan bin Fulan", "ubah entri");
  check((await deleteHistory(SLUG, sek, row!.id)).success && (await listHistory(SLUG, old)).length === 0, "hapus entri");

  check(!(await saveFoundedYear(SLUG, actor("bendahara"), 2009)).success, "tahun berdiri: bukan pengelola ditolak");
  check(!(await saveFoundedYear(SLUG, sek, 1700)).success, "tahun tidak masuk akal ditolak");
  check((await saveFoundedYear(SLUG, sek, 2009)).success && (await getSetting<number>(td, FOUNDED_YEAR_KEY, "general")) === 2009, "tahun berdiri tersimpan");

  check((await saveFoundedYear(SLUG, sek, null)).success && !(await getSetting(td, FOUNDED_YEAR_KEY, "general")), "tahun berdiri bisa dikosongkan");

  const names = (p: string[]) => leadersOf(p.map((position) => ({ position }))).map((x) => x.position).join("|");
  check(names(["Ketua Umum", "Ketua", "Sekretaris"]) === "Ketua Umum", "ada Ketua Umum: itu ketuanya");
  check(names(["Ketua", "Ketua Divisi Media", "Wakil Ketua"]) === "Ketua", "tanpa Ketua Umum: jabatan tepat Ketua");
} finally {
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
  if (tenantId) await db.execute(sql`delete from public.tenants where id = ${tenantId}`);
}
console.log(failed ? `${failed} gagal` : "semua lolos");
process.exit(failed ? 1 : 0);
