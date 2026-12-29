// Smoke periode kepengurusan + akses — HANYA DB lokal. Membuat tenant "smoketerm" sendiri lalu menghapusnya.
// Jalankan di apps/web: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-officer-term.ts
import { eq, inArray, sql } from "drizzle-orm";
import { db, tenants, members, tenantMemberships, user, createTenantDb, createTenantSchemaInDb, getSetting, upsertSetting } from "@jalajogja/db";
import { activateTerm, createTerm, currentOfficer, grantAccess, listTerms, mirrorRoleToActiveTerm, officerChoices, termEndingWarning, type Actor } from "../lib/officer-term.server";
import { acceptStaffInvite, findStaffInvite, isMemberEmail, mirrorStaffRole, sendStaffInvite, syncStaffAccess } from "../lib/officer-staff.server";
import { ACCESS_ENFORCEMENT_KEY, hasDashboardAccess, isPjRecipientAllowed } from "../lib/dashboard-access.server";
import { termEndDate } from "../lib/officer-term";
import { PJ_CONFIG_KEY } from "../lib/pj-config";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk database lokal.");

const SLUG = "smoketerm";
let failed = 0;
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok" : "GAGAL"}  ${label}`); if (!ok) failed++; };
const userIds: string[] = [];
const memberIds: string[] = [];
let tenantId = "";

async function person(name: string, hasAccount = true) {
  let authId: string | null = null;
  if (hasAccount) {
    authId = `smoke-term-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(user).values({ id: authId, name, email: `${authId}@contoh.test`, emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    userIds.push(authId);
  }
  const [m] = await db.insert(members).values({ name: `SMOKE ${name}`, betterAuthUserId: authId, memberNumber: `SMK-${crypto.randomUUID().slice(0, 8)}` })
    .returning({ id: members.id });
  memberIds.push(m!.id);
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: "admin" });
  return { memberId: m!.id, authId };
}

try {
  const [t] = await db.insert(tenants).values({ slug: SLUG, name: "Smoke Term" }).returning({ id: tenants.id });
  tenantId = t!.id;
  await createTenantSchemaInDb(db as never, SLUG);
  const td = createTenantDb(SLUG);
  const { schema } = td;

  const boss = await person("sekretaris");
  const siti = await person("siti");
  const budi = await person("budi", false);
  const [bossUser] = await td.db.insert(schema.users).values({ betterAuthUserId: boss.authId!, memberId: boss.memberId, role: "sekretaris" }).returning();
  const actor: Actor = { id: bossUser!.id, role: "sekretaris", memberId: boss.memberId, customRoleId: null };
  const roleOf = async (memberId: string) =>
    (await td.db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.memberId, memberId)))[0]?.role ?? null;
  const assign = (termId: string, memberId: string, position: string, accessRole: "ketua" | "custom" | "bendahara" | null, divisionId: string | null = null) =>
    td.db.insert(schema.officers).values({ termId, memberId, position, divisionId, periodStart: "2027-01-01", canSign: true, accessRole })
      .returning({ id: schema.officers.id }).then((r) => r[0]!.id);
  const current = async () => (await td.db.select({ id: schema.officers.id }).from(schema.officers).where(currentOfficer(td))).map((r) => r.id);

  check(termEndDate("2027-01-01", 2) === "2028-12-31", "tanggal selesai = mulai + masa − 1 hari");

  const t1 = await createTerm(td, { name: "Periode 1", startDate: "2027-01-01", endDate: null });
  const [div] = await td.db.insert(schema.divisions).values({ termId: t1, name: "Media", code: "MD" }).returning();
  const sitiT1 = await assign(t1, siti.memberId, "Admin Website", "bendahara", div!.id);
  await assign(t1, budi.memberId, "Staf Media", "bendahara");
  await assign(t1, boss.memberId, "Sekretaris", "ketua");
  check((await current()).length === 0, "draf belum berlaku");
  check((await roleOf(siti.memberId)) === null, "draf belum memberi akses");

  const c1 = await activateTerm(SLUG, t1, actor);
  check((await current()).includes(sitiT1), "periode aktif: pengurus berlaku");
  check((await roleOf(siti.memberId)) === "bendahara", "aktivasi memberi akses ke yang punya akun");
  check(c1.invited === 1 && (await roleOf(budi.memberId)) === null, "yang belum punya akun diundang, bukan diberi akses");
  check((await roleOf(boss.memberId)) === "sekretaris", "tidak bisa menaikkan peran sendiri lewat aktivasi");

  await upsertSetting(td, PJ_CONFIG_KEY, "notif", { keuangan: { enabled: true, targets: [{ type: "officer", officerId: sitiT1 }, { type: "division", divisionId: div!.id }] } });
  const t2 = await createTerm(td, { name: "Periode 2", startDate: "2029-01-01", endDate: "2030-12-31", copyFromId: t1 });
  const copies = await td.db.select().from(schema.divisions).where(eq(schema.divisions.termId, t2));
  check(copies.length === 1 && copies[0]!.name === "Media" && copies[0]!.id !== div!.id, "divisi disalin, bukan dipakai bersama");
  const sitiT2 = await assign(t2, siti.memberId, "Ketua", "ketua", copies[0]!.id);
  await activateTerm(SLUG, t2, actor);
  check((await roleOf(siti.memberId)) === "ketua", "periode berikutnya: peran naik jadi ketua");
  const terms = await listTerms(td);
  check(terms.filter((x) => x.status === "active").length === 1 && terms.find((x) => x.id === t1)!.status === "closed", "hanya satu periode aktif");
  const rows = await current();
  check(rows.length === 1 && rows[0] === sitiT2, "pengurus periode lama tidak berlaku lagi");
  const [history] = await td.db.select().from(schema.officers).where(eq(schema.officers.id, sitiT1));
  check(history!.accessRole === "bendahara" && history!.isActive, "riwayat periode lama utuh");

  const pj = await getSetting<{ keuangan: { targets: { officerId?: string; divisionId?: string }[] } }>(td, PJ_CONFIG_KEY, "notif");
  check(pj!.keuangan.targets[0]!.officerId === sitiT2 && pj!.keuangan.targets[1]!.divisionId === copies[0]!.id, "target PJ pindah ke periode baru");

  const [letter] = await td.db.insert(schema.letters).values({ type: "outgoing", subject: "uji", sender: "uji", recipient: "uji", letterDate: "2027-01-02", createdBy: bossUser!.id, issuerOfficerId: sitiT1 } as never).returning({ id: schema.letters.id });
  const choices = await td.db.select({ id: schema.officers.id }).from(schema.officers).where(officerChoices(td, [letter!.id]));
  check(choices.some((x) => x.id === sitiT1) && choices.some((x) => x.id === sitiT2), "surat lama tetap menampilkan pengurusnya");

  await mirrorRoleToActiveTerm(td, siti.memberId, "bendahara", null);
  const [mirrored] = await td.db.select().from(schema.officers).where(eq(schema.officers.id, sitiT2));
  check(mirrored!.accessRole === "bendahara", "ubah peran di halaman Pengguna ikut tercatat di periode aktif");

  await grantAccess(SLUG, { memberId: siti.memberId, role: null, customRoleId: null, actor });
  check((await roleOf(siti.memberId)) === null, "peran dicabut");
  await td.db.update(schema.users).set({ role: "owner" }).where(eq(schema.users.id, bossUser!.id));
  const other: Actor = { id: crypto.randomUUID(), role: "ketua", memberId: null, customRoleId: null };
  await grantAccess(SLUG, { memberId: boss.memberId, role: null, customRoleId: null, actor: other });
  check((await roleOf(boss.memberId)) === "owner", "owner tidak bisa dicabut");

  // Pencabutan membersihkan rencana di Draf; anggota yang sudah keluar tidak diberi akses
  const t3 = await createTerm(td, { name: "Periode 3", startDate: "2031-01-01", endDate: null });
  const sitiT3 = await assign(t3, siti.memberId, "Ketua", "ketua");
  await mirrorRoleToActiveTerm(td, siti.memberId, null, null);
  const [planned] = await td.db.select().from(schema.officers).where(eq(schema.officers.id, sitiT3));
  check(planned!.accessRole === null, "akses dicabut: rencana peran di Draf ikut hilang");
  const keluar = await person("keluar");
  await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, keluar.memberId));
  const gone = await grantAccess(SLUG, { memberId: keluar.memberId, role: "ketua", customRoleId: null, actor: other });
  check(gone.result === "skipped" && (await roleOf(keluar.memberId)) === null, "bukan anggota cabang: tidak diberi akses");
  let reactivated = false;
  try { await activateTerm(SLUG, t1, actor); reactivated = true; } catch { /* diharapkan */ }
  check(!reactivated && (await listTerms(td)).find((x) => x.id === t2)!.status === "active", "periode Selesai tidak bisa diaktifkan, periode aktif tetap");

  // ── Staf non-anggota ──
  await td.db.update(schema.officerTerms).set({ startDate: "2020-01-01", endDate: null }).where(eq(schema.officerTerms.id, t2)); // periode sedang berjalan
  const staffEmail = `smoke-term-staf-${crypto.randomUUID().slice(0, 8)}@contoh.test`;
  const [staff] = await td.db.insert(schema.officerStaff)
    .values({ termId: t2, name: "Office Boy", email: staffEmail, position: "Staf", accessRole: "bendahara" }).returning();
  const staffRole = async (authId: string) =>
    (await td.db.select().from(schema.users).where(eq(schema.users.betterAuthUserId, authId)))[0]?.role ?? null;
  await sendStaffInvite(SLUG, staff!.id); // SMTP lokal boleh gagal — token tetap dibuat
  const [sent] = await td.db.select().from(schema.officerStaff).where(eq(schema.officerStaff.id, staff!.id));
  const token = sent!.inviteToken!;
  check(!!token && (await findStaffInvite(SLUG, token))?.hasAccount === false, "undangan staf berlaku");
  check((await findStaffInvite(SLUG, crypto.randomUUID())) === null, "token sembarang ditolak");
  let staffAuth = "";
  const create = async (email: string, name: string) => {
    staffAuth = `smoke-term-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(user).values({ id: staffAuth, name, email, emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    userIds.push(staffAuth);
    return staffAuth;
  };
  const ok = await acceptStaffInvite({ slug: SLUG, token, sessionEmail: null, sessionUserId: null, createAccount: create });
  check(ok.success && (await staffRole(staffAuth)) === "bendahara", "terima undangan: akun dibuat dan diberi akses");
  const reuse = await acceptStaffInvite({ slug: SLUG, token, sessionEmail: null, sessionUserId: null, createAccount: create });
  check(!reuse.success, "tautan tidak bisa dipakai dua kali");
  await mirrorStaffRole(SLUG, staffAuth, null, null);
  const [off] = await td.db.select().from(schema.officerStaff).where(eq(schema.officerStaff.id, staff!.id));
  check(off!.isActive === false, "cabut akses di halaman Pengguna menonaktifkan baris staf");
  const staffMay = () => hasDashboardAccess(td, { id: crypto.randomUUID(), role: "bendahara", memberId: null, betterAuthUserId: staffAuth });
  check(!(await staffMay()), "staf diberhentikan: tidak bisa masuk dashboard");
  await td.db.update(schema.officerStaff).set({ isActive: true }).where(eq(schema.officerStaff.id, staff!.id));
  check(await staffMay(), "staf diaktifkan lagi: bisa masuk");
  await td.db.update(schema.officerTerms).set({ status: "closed" }).where(eq(schema.officerTerms.id, t2));
  check(!(await staffMay()), "periode selesai: staf tidak bisa masuk");
  await td.db.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, t2));
  check(await hasDashboardAccess(td, { id: crypto.randomUUID(), role: "owner", memberId: null, betterAuthUserId: staffAuth }), "owner selalu bisa masuk");
  await syncStaffAccess(SLUG, siti.authId!, "ketua", null);
  check((await roleOf(siti.memberId)) === null || (await staffRole(siti.authId!)) !== null, "jalur staf tidak mengubah akun pengurus");

  // Email yang sudah punya akun: wajib login sebagai akun itu
  const taken = await person("punya-akun");
  const takenEmail = (await db.select({ email: user.email }).from(user).where(eq(user.id, taken.authId!)))[0]!.email;
  await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, taken.memberId));
  const [staff2] = await td.db.insert(schema.officerStaff)
    .values({ termId: t2, name: "Admin", email: takenEmail, position: "Admin", accessRole: "bendahara" }).returning();
  await sendStaffInvite(SLUG, staff2!.id);
  const token2 = (await td.db.select().from(schema.officerStaff).where(eq(schema.officerStaff.id, staff2!.id)))[0]!.inviteToken!;
  const wrong = await acceptStaffInvite({ slug: SLUG, token: token2, sessionEmail: "lain@contoh.test", sessionUserId: boss.authId, createAccount: create });
  check(!wrong.success && (await staffRole(taken.authId!)) === null, "akun lain tidak bisa mengambil undangan");
  check(await isMemberEmail(tenantId, (await db.select({ email: user.email }).from(user).where(eq(user.id, siti.authId!)))[0]!.email), "email anggota dikenali");

  // ── Penegakan akses menurut periode ──
  await td.db.delete(schema.users).where(eq(schema.users.betterAuthUserId, siti.authId!));
  const [sitiUser] = await td.db.insert(schema.users).values({ betterAuthUserId: siti.authId!, memberId: siti.memberId, role: "ketua" }).returning();
  const who = { id: sitiUser!.id, role: "ketua", memberId: siti.memberId, betterAuthUserId: siti.authId! };
  const may = () => hasDashboardAccess(td, who);
  await td.db.update(schema.officerTerms).set({ startDate: "2020-01-01", endDate: null }).where(eq(schema.officerTerms.id, t2));
  await td.db.update(schema.officers).set({ isActive: false }).where(eq(schema.officers.memberId, siti.memberId));
  check(await may(), "penegakan mati: perilaku lama");
  await upsertSetting(td, ACCESS_ENFORCEMENT_KEY, "general", true);
  check(!(await may()), "menyala: jabatan nonaktif tidak bisa masuk");
  await td.db.update(schema.officers).set({ isActive: true, accessRole: null }).where(eq(schema.officers.id, sitiT2));
  check(!(await may()), "menyala: menjabat tanpa peran di periode ini tidak bisa masuk");
  await td.db.update(schema.officers).set({ accessRole: "ketua" }).where(eq(schema.officers.id, sitiT2));
  check(await may(), "menyala: menjabat aktif di periode berjalan bisa masuk");
  await td.db.update(schema.officerTerms).set({ endDate: "2020-12-31" }).where(eq(schema.officerTerms.id, t2));
  check(!(await may()), "menyala: tanggal periode lewat");
  check((await termEndingWarning(td))!.includes("sudah berakhir"), "peringatan periode berakhir");
  await td.db.update(schema.officerTerms).set({ endDate: null, status: "closed" }).where(eq(schema.officerTerms.id, t2));
  check(!(await may()), "menyala: periode ditutup");
  check(await hasDashboardAccess(td, { ...who, role: "owner" }), "menyala: owner tetap bisa masuk");
  await td.db.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, t2));
  check(await may(), "menyala: diaktifkan lagi, akses pulih");
  check(await isPjRecipientAllowed(td, sitiUser!.id), "tautan PJ: penerima yang menjabat diterima");
  await upsertSetting(td, ACCESS_ENFORCEMENT_KEY, "general", false);
  await td.db.update(schema.officers).set({ isActive: false }).where(eq(schema.officers.memberId, siti.memberId));
  check(!(await isPjRecipientAllowed(td, sitiUser!.id)), "tautan PJ: penerima yang diberhentikan ditolak");
  check(!(await isPjRecipientAllowed(td, crypto.randomUUID())), "tautan PJ: akun yang sudah dihapus ditolak");

  let second = false;
  try { await td.db.insert(schema.officerTerms).values({ name: "x", startDate: "2031-01-01", status: "active" }); second = true; } catch { /* diharapkan */ }
  check(!second, "database menolak dua periode aktif");
} finally {
  await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`)); // dibuat oleh skrip ini
  if (tenantId) await db.delete(tenants).where(eq(tenants.id, tenantId));
  if (memberIds.length) await db.delete(members).where(inArray(members.id, memberIds));
  if (userIds.length) await db.delete(user).where(inArray(user.id, userIds));
}
console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
