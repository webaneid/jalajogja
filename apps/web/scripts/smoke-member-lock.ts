// @ts-nocheck — alat dev (bun). Uji kunci edit anggota. HANYA DB lokal (migration 0098).
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-lock.ts
import { eq } from "drizzle-orm";
import { db, members, memberEditLocks } from "@jalajogja/db";
import { acquireEditLock, releaseEditLock, claimEditLock, getEditVersion, bumpEditVersion } from "../lib/member-lock.server";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");

let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };
const [m] = await db.insert(members).values({ name: "smoke-lock" }).returning();
const take = (token, userId, baseVersion) =>
  acquireEditLock({ memberId: m.id, token, userId, holderName: userId, holderTenantId: null, baseVersion });
try {
  ok("orang pertama dapat kunci", (await take("t1", "a", 0)).ok);
  const b = await take("t2", "b", 0);
  ok("orang kedua ditolak: sedang diedit", !b.ok && b.reason === "locked" && b.holderName === "a");
  ok("orang kedua tidak bisa menyimpan", !(await claimEditLock(m.id, "t2", "b")));
  ok("tanpa token ditolak", !(await claimEditLock(m.id, null, "a")));
  ok("token orang lain dipakai user lain ditolak", !(await claimEditLock(m.id, "t1", "b")));
  ok("pemegang bisa menyimpan", await claimEditLock(m.id, "t1", "a") && (await getEditVersion(m.id)) === 1);
  ok("penulis lain ditolak selagi dipegang", !(await bumpEditVersion(m.id, "b")));
  ok("tab sama boleh ambil ulang walau versi dimuat lama", (await take("t1", "a", 0)).ok);
  await releaseEditLock(m.id, "t1", "a");
  const stale = await take("t2", "b", 0);
  ok("layar basi ditolak", !stale.ok && stale.reason === "stale");
  ok("setelah muat ulang boleh", (await take("t2", "b", 1)).ok);
  ok("pemegang lama tidak bisa menimpa", !(await claimEditLock(m.id, "t1", "a")));
  await db.update(memberEditLocks).set({ expiresAt: new Date(0) }).where(eq(memberEditLocks.memberId, m.id));
  ok("kunci kedaluwarsa bisa diambil orang lain", (await take("t3", "c", 1)).ok);
  await releaseEditLock(m.id, "t3", "c");
  ok("lepas lalu simpan susulan dari tab itu masih sah", await claimEditLock(m.id, "t3", "c"));
  await releaseEditLock(m.id, "t3", "c");
  const race = await Promise.all([take("r1", "x", 2), take("r2", "y", 2)]);
  ok("dua orang bersamaan: hanya satu dapat", race.filter((r) => r.ok).length === 1);
  const beat = (token, userId) => acquireEditLock({ memberId: m.id, token, userId, holderName: userId, holderTenantId: null, baseVersion: await_v, beat: true });
  const await_v = await getEditVersion(m.id);
  await db.update(memberEditLocks).set({ expiresAt: new Date(0) }).where(eq(memberEditLocks.memberId, m.id));
  ok("tab A ambil", (await take("tabA", "u", await_v)).ok);
  ok("tab B (orang sama) ambil alih", (await take("tabB", "u", await_v)).ok);
  const lost = await beat("tabA", "u");
  ok("detak tab A tidak merebut balik", !lost.ok && lost.reason === "taken");
  ok("detak tab B memperpanjang", (await beat("tabB", "u")).ok);
  ok("penulis sama membatalkan form terbuka", await bumpEditVersion(m.id, "u") && !(await claimEditLock(m.id, "tabB", "u")));
} finally {
  await db.delete(members).where(eq(members.id, m.id));
}
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
