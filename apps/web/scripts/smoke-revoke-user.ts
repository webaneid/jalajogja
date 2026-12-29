/**
 * Cabut akses tanpa menghapus (ADR-0012). DB LOKAL saja: membuat lalu menghapus tenant "smokerevoke".
 * bun run --preload ./scripts/stub-server-only.ts scripts/smoke-revoke-user.ts
 */
import { and, eq, sql } from "drizzle-orm";
import { db, createTenantDb, createTenantSchemaInDb, tenants, user, members } from "@jalajogja/db";
import { activeUser, grantUser, revokeUser } from "@/lib/tenant-user";
import { hasDashboardAccess } from "@/lib/dashboard-access.server";
import { mirrorStaffRole } from "@/lib/officer-staff.server";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const SLUG = "smokerevoke";
let ok = 0, fail = 0, memberId = "";
const check = (name: string, cond: boolean) => { cond ? ok++ : fail++; console.log(`${cond ? "  ok " : "GAGAL"} ${name}`); };

try {
  await db.insert(tenants).values({ slug: SLUG, name: "Smoke Cabut" });
  await createTenantSchemaInDb(db, SLUG);
  await db.insert(user).values(["u0", "u1"].map((n) => ({ id: `${SLUG}-${n}`, name: n, email: `${n}@${SLUG}.test` })) as never);
  const tc = createTenantDb(SLUG);
  const { db: tdb, schema } = tc;
  const [role] = await tdb.insert(schema.customRoles).values({ name: "Admin Toko", permissions: { toko: "full" } }).returning({ id: schema.customRoles.id });
  const id = (await grantUser(tdb, schema, { betterAuthUserId: `${SLUG}-u1`, role: "custom", customRoleId: role!.id }))!;
  const owner = (await grantUser(tdb, schema, { betterAuthUserId: `${SLUG}-u0`, role: "owner" }))!;
  const [doc] = await tdb.insert(schema.invoices)
    .values({ invoiceNumber: "X-1", sourceType: "manual", customerName: "x", subtotal: "1", total: "1", createdBy: id } as never).returning({ id: schema.invoices.id });
  const row = async () => (await tdb.select().from(schema.users).where(eq(schema.users.id, id)))[0]!;

  await revokeUser(tdb, schema, id);
  const gone = await row();
  check("baris tetap ada, peran nonaktif, role kustom dilepas", gone.role === "nonaktif" && gone.customRoleId === null);
  const [kept] = await tdb.select({ by: schema.invoices.createdBy }).from(schema.invoices).where(eq(schema.invoices.id, doc!.id));
  check("catatan tetap tercatat atas orang itu", kept!.by === id);
  check("tidak bisa masuk dashboard", !(await hasDashboardAccess(tc, { id, role: gone.role, memberId: null, betterAuthUserId: `${SLUG}-u1` })));
  check("tidak dihitung sebagai pengguna", (await tdb.select().from(schema.users).where(and(eq(schema.users.id, id), activeUser(schema)))).length === 0);
  await tdb.delete(schema.customRoles).where(eq(schema.customRoles.id, role!.id));
  check("role kustomnya bisa dihapus", true);
  check("akses diberikan lagi: baris yang sama", (await grantUser(tdb, schema, { betterAuthUserId: `${SLUG}-u1`, role: "bendahara" })) === id && (await row()).role === "bendahara");
  check("baris aktif tidak ditimpa", (await grantUser(tdb, schema, { betterAuthUserId: `${SLUG}-u1`, role: "ketua" })) === null && (await row()).role === "bendahara");
  const [term] = await tdb.insert(schema.officerTerms).values({ name: "A", startDate: "2020-01-01" }).returning({ id: schema.officerTerms.id });
  const [person] = await db.insert(members).values({ name: "Smoke Cabut" }).returning({ id: members.id });
  memberId = person!.id;
  const [staff] = await tdb.insert(schema.officerStaff)
    .values({ termId: term!.id, name: "x", email: "x@x.test", position: "x", accessRole: "bendahara", memberId } as never).returning({ id: schema.officerStaff.id });
  await mirrorStaffRole(SLUG, `${SLUG}-u1`, null, null, memberId);
  const [off] = await tdb.select({ active: schema.officerStaff.isActive }).from(schema.officerStaff).where(eq(schema.officerStaff.id, staff!.id));
  check("baris staf tanpa akun ikut dimatikan saat akses dicabut", off!.active === false);
  await revokeUser(tdb, schema, owner);
  check("owner tidak bisa dicabut", (await tdb.select().from(schema.users).where(eq(schema.users.id, owner)))[0]!.role === "owner");
} catch (e) {
  fail++; console.error("GAGAL:", e instanceof Error ? e.message : e);
} finally {
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
  await db.delete(tenants).where(eq(tenants.slug, SLUG));
  await db.delete(user).where(sql`${user.id} LIKE ${SLUG + "-%"}`);
  if (memberId) await db.delete(members).where(eq(members.id, memberId));
  console.log(`\n${ok} ok, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}
