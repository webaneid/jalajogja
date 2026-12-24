// @ts-nocheck — alat dev (bun). Uji batas akses anggota/akun lintas tenant. HANYA DB lokal.
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-access.ts
import { eq, inArray } from "drizzle-orm";
import { db, members, profiles, tenants, tenantMemberships, user, producerLogins, importBatches, importBatchRows, createTenantDb } from "@jalajogja/db";
import { canControlMemberIdentity, isProfileVisibleToTenant, checkProfileDeletion, mayAttachLogin } from "../lib/member-access.server";
import { isAssignableRole } from "../lib/permissions";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");

let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };
const tag = `smoke-${Date.now()}`;
const [A, B] = await db.select().from(tenants).limit(2);
if (!B) throw new Error("Butuh 2 tenant lokal.");
const ids = { members: [], users: [], profiles: [], batches: [] };
const staffDb = createTenantDb(A.slug);

const newUser = async (k) => {
  const id = `${tag}-${k}`;
  await db.insert(user).values({ id, name: k, email: `${id}@smoke.test` });
  ids.users.push(id);
  return id;
};
const newMember = async (account, ...memberships) => {
  const [m] = await db.insert(members).values({ name: tag, betterAuthUserId: account ? await newUser(`m${ids.members.length}`) : null }).returning();
  ids.members.push(m.id);
  for (const [t, via] of memberships)
    await db.insert(tenantMemberships).values({ tenantId: t.id, memberId: m.id, status: "active", registeredVia: via });
  return m;
};
const can = (t, m, actor = "orang-lain") => canControlMemberIdentity(t.id, m.id, actor);

ok("role owner/sembarang DITOLAK diberikan", !isAssignableRole("owner") && !isAssignableRole("admin") && !isAssignableRole(undefined));
ok("role pengurus biasa boleh", ["ketua","sekretaris","bendahara","custom"].every(isAssignableRole));

try {
  const own = await newMember(true, [A, "admin"]);
  ok("pembuat boleh mengendalikan anggotanya", await can(A, own));
  ok("tenant lain DITOLAK (bukan anggota)", !(await can(B, own)));

  const autoSync = await newMember(true, [A, "admin"], [B, "auto_marhalah"]);
  ok("pembuat tetap boleh walau ada keanggotaan otomatis", await can(A, autoSync));
  ok("tenant keanggotaan otomatis DITOLAK", !(await can(B, autoSync)));

  const linked = await newMember(true, [A, "admin"], [B, "import"]);
  ok("tenant penaut lewat import DITOLAK", !(await can(B, linked)));
  ok("pembuat DITOLAK setelah anggota dipakai tenant lain non-otomatis", !(await can(A, linked)));

  const selfReg = await newMember(true, [B, "import"]);
  ok("punya akun + tertaut import (tanpa keanggotaan lain) DITOLAK", !(await can(B, selfReg)));

  const imported = await newMember(false, [A, "import"]);
  ok("belum punya akun, hanya di sini → boleh", await can(A, imported));
  const sharedNoAcc = await newMember(false, [A, "import"], [B, "import"]);
  ok("belum punya akun tapi bersama → DITOLAK", !(await can(B, sharedNoAcc)));

  // Kasus nyata: semua anggota otomatis masuk IKPM Pusat
  const mkImportRow = async (t, m, existingMemberId) => {
    const [b] = await db.insert(importBatches).values({ tenantId: t.id, importedByUserId: tag, fileName: "smoke.xlsx", totalRows: 1 }).returning();
    ids.batches.push(b.id);
    await db.insert(importBatchRows).values({ batchId: b.id, rowNumber: 1, status: "inserted", memberId: m.id, data: { existingMemberId } });
  };
  const created = await newMember(false, [A, "import"], [B, "auto_pusat"]);
  await mkImportRow(A, created, null);
  ok("buatan import + auto_pusat → pengimport boleh", await can(A, created));
  ok("tenant auto_pusat atas buatan import DITOLAK", !(await can(B, created)));
  const onlyLinked = await newMember(false, [A, "import"], [B, "auto_pusat"]);
  await mkImportRow(A, onlyLinked, onlyLinked.id);
  ok("hanya ditautkan import + auto_pusat → DITOLAK", !(await can(A, onlyLinked)));
  const claimed = await newMember(true, [A, "import"], [B, "auto_pusat"]);
  await mkImportRow(A, claimed, null);
  ok("buatan import yang sudah punya akun → DITOLAK", !(await can(A, claimed)));

  const staff = await newMember(true, [A, "admin"]);
  const actorIsSelf = staff.betterAuthUserId;
  await staffDb.db.insert(staffDb.schema.users).values({ betterAuthUserId: actorIsSelf, memberId: staff.id, role: "owner" });
  ok("akun pengurus DITOLAK untuk admin lain", !(await can(A, staff)));
  ok("pengurus boleh mengubah miliknya sendiri", await can(A, staff, actorIsSelf));

  ok("undangan: anggota bersama tanpa akun DITOLAK", !(await mayAttachLogin(B.id, sharedNoAcc.id, "x")));
  ok("undangan: anggota sendiri tanpa akun boleh", await mayAttachLogin(A.id, imported.id, "x"));
  ok("undangan: anggota yang sudah punya akun boleh", await mayAttachLogin(B.id, linked.id, "x"));

  const seller = await newMember(true, [A, "admin"]);
  await db.insert(producerLogins).values({ userId: seller.betterAuthUserId, tenantId: A.id, producerId: crypto.randomUUID() });
  ok("akun produsen DITOLAK untuk admin", !(await can(A, seller)));

  const mkProfile = async (t, authId) => {
    const n = ids.profiles.length;
    const [p] = await db.insert(profiles).values({ name: tag, email: `${tag}-p${n}@smoke.test`, phone: `+62000${Date.now()}${n}`, registeredAtTenant: t.id, betterAuthUserId: authId }).returning();
    ids.profiles.push(p.id);
    return p;
  };
  const pa = await mkProfile(A, await newUser("p"));
  ok("akun publik terlihat di tenantnya", await isProfileVisibleToTenant(A, pa.id));
  ok("akun publik TIDAK terlihat tenant lain", !(await isProfileVisibleToTenant(B, pa.id)));
  ok("tenant lain DITOLAK menghapus", !(await checkProfileDeletion(B.id, pa.id)).ok);
  ok("tenant sendiri boleh menghapus", (await checkProfileDeletion(A.id, pa.id)).deleteAuthUserId === pa.betterAuthUserId);
  const pStaff = await mkProfile(A, actorIsSelf);
  ok("akun publik milik pengurus DITOLAK dihapus", !(await checkProfileDeletion(A.id, pStaff.id)).ok);
  const pMember = await mkProfile(A, own.betterAuthUserId);
  const d = await checkProfileDeletion(A.id, pMember.id);
  ok("login yang dipakai anggota tidak ikut dihapus", d.ok && d.deleteAuthUserId === null);
} finally {
  if (ids.users.length) await staffDb.db.delete(staffDb.schema.users).where(inArray(staffDb.schema.users.betterAuthUserId, ids.users));
  if (ids.profiles.length) await db.delete(profiles).where(inArray(profiles.id, ids.profiles));
  if (ids.batches.length) await db.delete(importBatches).where(inArray(importBatches.id, ids.batches));
  if (ids.members.length) {
    await db.delete(tenantMemberships).where(inArray(tenantMemberships.memberId, ids.members));
    await db.delete(members).where(inArray(members.id, ids.members));
  }
  if (ids.users.length) await db.delete(user).where(inArray(user.id, ids.users));
}
console.log(fails ? `\n${fails} GAGAL` : "\nSEMUA LULUS");
process.exit(fails ? 1 : 0);
