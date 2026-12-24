// @ts-nocheck — alat dev (bun). Uji aturan Anggota Pending + query dashboard. HANYA DB lokal.
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-pending.ts
import { inArray } from "drizzle-orm";
import { db, members, tenants, tenantMemberships } from "@jalajogja/db";
import { getPendingMembers } from "../lib/member-pending.server";
import { getMemberDashboard } from "../lib/member-dashboard.server";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");

let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };
const [t] = await db.select().from(tenants).limit(1);
const ids = [];
const add = async (via, extra = {}) => {
  const [m] = await db.insert(members).values({ name: "smoke-pending" }).returning();
  ids.push(m.id);
  await db.insert(tenantMemberships).values({ tenantId: t.id, memberId: m.id, status: "active", registeredVia: via, ...extra });
  return m.id;
};
const all = { usaha: true, pesantren: true, profesional: true };
try {
  const selfForum = await add("self", { forumStatus: "pending" });
  const selfRejected = await add("self", { forumStatus: "rejected" });
  const selfNumbered = await add("self", { forumStatus: "pending", membershipNumber: `SMOKE-${Date.now()}` });
  const selfActiveNoNumber = await add("self", { forumStatus: "active" });
  const imported = await add("import", { forumStatus: "pending" });
  const admin = await add("admin", { forumStatus: "pending" });

  const forum = (await getPendingMembers(t.id, "forum", t.slug)).map((p) => p.id);
  ok("forum: daftar sendiri menunggu/ditolak = pending", forum.includes(selfForum) && forum.includes(selfRejected));
  ok("forum: punya nomor atau aktif = anggota", !forum.includes(selfNumbered) && !forum.includes(selfActiveNoNumber));
  ok("forum: import & admin selalu anggota", !forum.includes(imported) && !forum.includes(admin));

  const cabang = await getPendingMembers(t.id, "cabang", t.slug);
  const c = cabang.map((p) => p.id);
  ok("cabang: daftar sendiri belum lengkap = pending", c.includes(selfForum) && cabang.find((p) => p.id === selfForum).missing.length > 0);
  ok("cabang: import & admin belum lengkap tetap anggota", !c.includes(imported) && !c.includes(admin));

  const base = await getMemberDashboard(t.id, [], all);
  const less = await getMemberDashboard(t.id, forum, all);
  ok("dashboard jalan dan tidak menghitung pending", base.sum.total - less.sum.total === forum.length && less.directory.length === 3);
  ok("sebaran angkatan menjumlah ke total", less.angkatan.reduce((s, a) => s + a.n, 0) === less.sum.total);
} finally {
  await db.delete(tenantMemberships).where(inArray(tenantMemberships.memberId, ids));
  await db.delete(members).where(inArray(members.id, ids));
}
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
