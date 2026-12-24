// @ts-nocheck — alat dev (bun). Uji persetujuan perubahan data anggota. HANYA DB lokal.
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-change.ts
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db, members, contacts, tenants, tenantMemberships, user, memberChangeRequests, decryptPii } from "@jalajogja/db";
import { requestChange, decideRequest, needsApproval, stripPublicFlags, getPendingForTenant, getPendingForUser, cancelRequest } from "../lib/member-change.server";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");
let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };

const [tenant] = await db.select().from(tenants).where(eq(tenants.isActive, true)).limit(1);
const uid = randomUUID(), other = randomUUID();
await db.insert(user).values([uid, other].map((id) => ({ id, name: "smoke", email: `${id}@smoke.invalid` })));
const [c] = await db.insert(contacts).values({ phone: "+6281100000001" }).returning();
const [m] = await db.insert(members).values({ name: "Smoke Lama", betterAuthUserId: uid, contactId: c.id }).returning();
await db.insert(tenantMemberships).values({ tenantId: tenant.id, memberId: m.id });
const me = () => db.select().from(members).where(eq(members.id, m.id)).then((r) => r[0]);
const hp = () => db.select().from(contacts).where(eq(contacts.id, c.id)).then((r) => r[0]);
const ask = (incoming) => requestChange({ slug: tenant.slug, tenantId: tenant.id, memberId: m.id, actorUserId: other, incoming });
const pending = () => getPendingForTenant(tenant.id, m.id);

try {
  ok("admin lain butuh persetujuan, diri sendiri tidak", (await needsApproval(m.id, other)) && !(await needsApproval(m.id, uid)));
  ok("flag publik entri dibuang", !("isPhonePublic" in stripPublicFlags([{ isPhonePublic: true, name: "x" }])[0]));
  ok("tanpa perubahan = tanpa permintaan", !(await ask({ name: "Smoke Lama", phone: "081100000001", isPhonePublic: false, nik: "" })));
  ok("perubahan diajukan", await ask({ name: "Smoke Baru", nik: "3404000000000001" }));
  await ask({ phone: "081100000002" });
  ok("digabung jadi satu", (await pending()).fields.length === 3);
  ok("data belum berubah", (await me()).name === "Smoke Lama" && (await hp()).phone === "+6281100000001");
  const raw = await db.select().from(memberChangeRequests).where(eq(memberChangeRequests.memberId, m.id));
  ok("NIK tidak tersimpan polos", !JSON.stringify(raw).includes("3404000000000001"));
  const id = (await pending()).id;
  ok("orang lain tidak bisa menyetujui", !(await decideRequest(other, id, true)).success && (await me()).name === "Smoke Lama");
  ok("orang lain tidak melihatnya", (await getPendingForUser(other)).length === 0 && (await getPendingForUser(uid)).length === 1);
  await cancelRequest(randomUUID(), id);
  ok("tenant lain tidak bisa membatalkan", !!(await pending()));
  ok("disetujui", (await decideRequest(uid, id, true)).success);
  const after = await me();
  ok("data diterapkan", after.name === "Smoke Baru" && decryptPii(after.nik) === "3404000000000001" && !!after.nikHash && (await hp()).phone === "+6281100000002");
  ok("tidak bisa dipakai dua kali", !(await decideRequest(uid, id, true)).success);

  await ask({ name: "Dari Admin" });
  await db.update(members).set({ name: "Diubah Sendiri" }).where(eq(members.id, m.id));
  const stale = (await pending()).id;
  ok("data sudah berubah → tidak menimpa", !(await decideRequest(uid, stale, true)).success && (await me()).name === "Diubah Sendiri");

  await ask({ name: "Usulan 1" });
  const first = (await pending()).id;
  await ask({ name: "Usulan 1", phone: "081100000009" });
  ok("isi berubah → ID baru, ID lama tidak bisa disetujui", (await pending()).id !== first && !(await decideRequest(uid, first, true)).success);
  await ask({ name: "Diubah Sendiri" });
  ok("nilai dikembalikan → usulan field itu ditarik", (await pending()).fields.join() === "Nomor HP");
  await ask({ phone: "081100000002" });
  ok("semua ditarik → permintaan batal", !(await pending()));

  await ask({ name: "Ditolak" });
  ok("ditolak → tetap", (await decideRequest(uid, (await pending()).id, false)).success && (await me()).name === "Diubah Sendiri" && !(await pending()));

  await ask({ name: "Kedaluwarsa" });
  const exp = (await pending()).id;
  await db.update(memberChangeRequests).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(memberChangeRequests.id, exp));
  ok("kedaluwarsa tidak bisa disetujui", !(await decideRequest(uid, exp, true)).success);
} finally {
  await db.delete(members).where(eq(members.id, m.id));
  await db.delete(contacts).where(eq(contacts.id, c.id));
  await db.delete(user).where(inArray(user.id, [uid, other]));
}
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
