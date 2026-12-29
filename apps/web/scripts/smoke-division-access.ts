/**
 * Hak akses per divisi (ADR-0011). DB LOKAL saja: membuat lalu menghapus tenant "smokediv".
 * bun run --preload ./scripts/stub-server-only.ts scripts/smoke-division-access.ts
 */
import { eq, sql } from "drizzle-orm";
import { db, createTenantDb, createTenantSchemaInDb, members, tenants, upsertSetting } from "@jalajogja/db";
import { divisionPermissions } from "@/lib/division-access.server";
import { canAccess, canDelete, cleanPermissions, getPermission, isAssignableRole, isOfficerRole, mergePermissions } from "@/lib/permissions";
import { createTerm } from "@/lib/officer-term.server";
import { canonicalUuid } from "@/lib/officer-term";
import { pjDivisionGuard } from "@/lib/pj-guard.server";
import { PJ_CONFIG_KEY } from "@/lib/pj-config";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
const SLUG = "smokediv";
let ok = 0, fail = 0;
const check = (name: string, cond: boolean) => { cond ? ok++ : fail++; console.log(`${cond ? "  ok " : "GAGAL"} ${name}`); };
const rejected = async (q: Promise<unknown>) => q.then(() => false, () => true);

let memberId = "";
try {
  await db.insert(tenants).values({ slug: SLUG, name: "Smoke Divisi" });
  await createTenantSchemaInDb(db, SLUG);
  const tc = createTenantDb(SLUG);
  const { db: tdb, schema } = tc;
  [{ id: memberId }] = await db.insert(members).values({ name: "Smoke Divisi" }).returning({ id: members.id });

  const termId = await createTerm(tc, { name: "A", startDate: "2020-01-01", endDate: null });
  await tdb.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, termId));
  const division = async (name: string, permissions: unknown) =>
    (await tdb.insert(schema.divisions).values({ termId, name, permissions }).returning({ id: schema.divisions.id }))[0]!.id;
  const humas = await division("Humas", { website: "edit", surat: "read" });
  const dana = await division("Dana", { website: "read", keuangan: "full" });
  const officer = (divisionId: string, accessRole: "divisi" | "custom" | null) =>
    tdb.insert(schema.officers).values({ termId, memberId, divisionId, position: "Staf", periodStart: "2020-01-01", accessRole })
      .returning({ id: schema.officers.id });

  const [first] = await officer(humas, null);
  check("tanpa dicentang: tidak dapat apa-apa", Object.keys(await divisionPermissions(tc, memberId)).length === 0);
  await tdb.update(schema.officers).set({ accessRole: "divisi" }).where(eq(schema.officers.id, first!.id));
  let p = await divisionPermissions(tc, memberId);
  check("ikut divisinya", p.website === "edit" && p.surat === "read" && !p.keuangan);
  await officer(dana, "divisi");
  p = await divisionPermissions(tc, memberId);
  check("dua divisi: yang paling tinggi", p.website === "edit" && p.keuangan === "full");

  const user = { role: "divisi", customRole: { permissions: p } };
  check("fungsi izin mengikuti", canAccess(user, "website", "edit") && !canDelete(user, "website") && canDelete(user, "keuangan"));
  check("modul lain tertutup", getPermission(user, "anggota") === "none");

  await tdb.update(schema.divisions).set({ isActive: false }).where(eq(schema.divisions.id, dana));
  check("divisi nonaktif tidak dihitung", !(await divisionPermissions(tc, memberId)).keuangan);

  const copyId = await createTerm(tc, { name: "B", startDate: "2030-01-01", endDate: null, copyFromId: termId });
  const copies = await tdb.select().from(schema.divisions).where(eq(schema.divisions.termId, copyId));
  check("salin periode menyalin hak akses", copies.length === 2 && copies.every((d) => Object.keys(cleanPermissions(d.permissions)).length > 0));
  await tdb.update(schema.divisions).set({ permissions: { toko: "full" } }).where(eq(schema.divisions.termId, copyId));
  check("ubah periode baru tidak mengubah yang lama", !(await divisionPermissions(tc, memberId)).toko);
  await tdb.update(schema.officerTerms).set({ status: "closed" }).where(eq(schema.officerTerms.id, termId));
  check("periode selesai: hak hilang", Object.keys(await divisionPermissions(tc, memberId)).length === 0);

  check("tanpa PJ: tidak ada yang dibatasi", !(await pjDivisionGuard(tc)).byId(dana));
  await upsertSetting(tc, PJ_CONFIG_KEY, "notif", { keuangan: { enabled: true, targets: [{ type: "division", divisionId: dana }] } });
  const guard = await pjDivisionGuard(tc);
  const danaCopy = copies.find((d) => d.name === "Dana")!.id;
  check("divisi PJ dikenali", guard.byId(dana) && !guard.byId(humas) && !guard.byId(null));
  check("salinan bernama sama di periode Draf ikut dibatasi", guard.byId(danaCopy) && guard.byName(" dana "));
  await upsertSetting(tc, PJ_CONFIG_KEY, "notif", { keuangan: { enabled: true, targets: [], backup: { type: "division", divisionId: humas } } });
  check("divisi PJ cadangan ikut dibatasi", (await pjDivisionGuard(tc)).byId(humas));
  check("ID huruf besar dibakukan", canonicalUuid(dana.toUpperCase()) === dana);
  check("ID tanpa tanda hubung / berkurung ditolak", canonicalUuid(dana.replace(/-/g, "")) === undefined && canonicalUuid(`{${dana}}`) === undefined);
  check("modul/level tak dikenal dibuang", JSON.stringify(cleanPermissions({ x: "full", website: "admin", toko: "none" })) === "{}");
  check("own kalah dari read", mergePermissions([{ surat: "own" }, { surat: "read" }]).surat === "read");
  check('"divisi" tidak bisa diberikan lewat undangan pengguna', !isAssignableRole("divisi") && isOfficerRole("divisi") && !isOfficerRole("owner"));

  await tdb.execute(sql.raw(`INSERT INTO "tenant_${SLUG}".custom_roles (name) VALUES ('x')`));
  const [cr] = await tdb.select({ id: schema.customRoles.id }).from(schema.customRoles).where(eq(schema.customRoles.name, "x"));
  check("DB menolak peran divisi yang membawa role kustom", await rejected(tdb.execute(sql.raw(
    `INSERT INTO "tenant_${SLUG}".tenant_invites (member_id, role, custom_role_id, token, expires_at) VALUES (gen_random_uuid(), 'divisi', '${cr!.id}', 'x', NOW())`))));
} catch (e) {
  fail++; console.error("GAGAL:", e);
} finally {
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
  await db.delete(tenants).where(eq(tenants.slug, SLUG));
  if (memberId) await db.delete(members).where(eq(members.id, memberId));
  console.log(`\n${ok} ok, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}
