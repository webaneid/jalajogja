// @ts-nocheck — alat dev (bun). Uji kode aktivasi. HANYA DB lokal (migration 0099).
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-activation.ts
import { eq, inArray } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { db, members, contacts, user, account, session, accountActivationCodes as codes } from "@jalajogja/db";
import { issueActivationCode, redeemActivationCode } from "../lib/activation-code.server";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");

let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };
const tag = `smoke-${Date.now()}`;
// Nilai uji dibuat acak tiap jalan
const [pw1, pw2, pw3, pw4] = Array.from({ length: 4 }, () => crypto.randomUUID());
const [m] = await db.insert(members).values({ name: tag }).returning();
const email = `${tag}@smoke.test`;
let linkId;
const issue = async () => { const r = await issueActivationCode(m.id, "admin"); linkId = r.linkId; return r.code; };
const go = (code, password, extra = {}) => redeemActivationCode({ linkId, code, password, ...extra });
const me = () => db.select().from(members).where(eq(members.id, m.id)).then((r) => r[0]);
const cred = async () => (await db.select().from(account).where(eq(account.userId, (await me()).betterAuthUserId)))[0];
try {
  const c1 = await issue();
  ok("kode tidak disimpan apa adanya", (await db.select().from(codes).where(eq(codes.memberId, m.id)))[0].codeHash !== c1);
  ok("kode salah ditolak", !(await go("AAAAAAAAAA", pw1, { email })).ok);
  ok("tanpa email ditolak", !(await go(c1, pw1)).ok);
  const r = await go(c1.toLowerCase(), pw1, { email });
  ok("aktivasi membuat akun", r.ok && r.email === email && !!(await me()).betterAuthUserId);
  ok("password tersimpan benar", await verifyPassword({ hash: (await cred()).password, password: pw1 }));
  ok("kode sekali pakai", !(await go(c1, pw2)).ok);

  const uid = (await me()).betterAuthUserId;
  await db.insert(session).values({ id: tag, userId: uid, token: tag, expiresAt: new Date(Date.now() + 1e6) });
  const c2 = await issue();
  ok("reset mengganti password", (await go(c2, pw2, { email: "penyerang@x.test" })).ok
    && await verifyPassword({ hash: (await cred()).password, password: pw2 }));
  ok("email akun tidak berubah dan sesi dicabut", (await db.select().from(user).where(eq(user.id, uid)))[0].email === email
    && (await db.select().from(session).where(eq(session.userId, uid))).length === 0);

  const c3 = await issue();
  await Promise.all(Array.from({ length: 8 }, () => go("BBBBBBBBBB", pw3)));
  ok("setelah 5 salah, kode benar pun ditolak", !(await go(c3, pw3)).ok);
  const c4 = await issue();
  await db.update(codes).set({ expiresAt: new Date(0) }).where(eq(codes.memberId, m.id));
  ok("kode kedaluwarsa ditolak", !(await go(c4, pw3)).ok);
  const c5 = await issue();
  const both = await Promise.all([go(c5, pw3), go(c5, pw4)]);
  ok("dua penukaran bersamaan: hanya satu", both.filter((x) => x.ok).length === 1);
  const c6 = await issue();
  ok("memberId bukan pengenal tautan", !(await redeemActivationCode({ linkId: m.id, code: c6, password: pw3 })).ok);
  await db.update(members).set({ betterAuthUserId: null }).where(eq(members.id, m.id));
  ok("akun berubah setelah kode terbit → batal", !(await go(c6, pw3)).ok);
  await db.update(members).set({ betterAuthUserId: uid }).where(eq(members.id, m.id));
} finally {
  const row = await me();
  await db.delete(members).where(eq(members.id, m.id));
  if (row.contactId) await db.delete(contacts).where(eq(contacts.id, row.contactId));
  if (row.betterAuthUserId) await db.delete(user).where(inArray(user.id, [row.betterAuthUserId]));
}
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
