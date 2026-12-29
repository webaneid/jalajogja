// Smoke periode kepengurusan + akses — HANYA DB lokal. Membuat tenant "smoketerm" sendiri lalu menghapusnya.
// Jalankan di apps/web: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-officer-term.ts
import { activeUser } from "@/lib/tenant-user";
import { and, eq, inArray, sql } from "drizzle-orm";
import { contacts, db, tenants, members, tenantMemberships, user, createTenantDb, createTenantSchemaInDb, getSetting, upsertSetting } from "@jalajogja/db";
import { createTerm, syncTerms, currentOfficer, grantAccess, listTerms, mirrorRoleToActiveTerm, officerChoices, termEndingWarning, type Actor } from "../lib/officer-term.server";
import { acceptStaffInvite, findStaffInvite, isMemberEmail, mirrorStaffRole, sendStaffInvite, staffFromMember, syncStaffAccess } from "../lib/officer-staff.server";
import { ACCESS_ENFORCEMENT_KEY, hasDashboardAccess, isPjRecipientAllowed } from "../lib/dashboard-access.server";
import { termEndDate } from "../lib/officer-term";
import { overlaps, termStatuses } from "../lib/term-dates";
import { PJ_CONFIG_KEY } from "../lib/pj-config";

if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk database lokal.");

const SLUG = "smoketerm";
let failed = 0;
const check = (ok: boolean, label: string) => { console.log(`${ok ? "ok" : "GAGAL"}  ${label}`); if (!ok) failed++; };
const userIds: string[] = [];
const contactIds: string[] = [];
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
    (await td.db.select({ role: schema.users.role }).from(schema.users).where(and(eq(schema.users.memberId, memberId), activeUser(schema))))[0]?.role ?? null;
  const assign = (termId: string, memberId: string, position: string, accessRole: "ketua" | "custom" | "bendahara" | null, divisionId: string | null = null) =>
    td.db.insert(schema.officers).values({ termId, memberId, position, divisionId, periodStart: "2020-01-01", canSign: true, accessRole })
      .returning({ id: schema.officers.id }).then((r) => r[0]!.id);
  const current = async () => (await td.db.select({ id: schema.officers.id }).from(schema.officers).where(currentOfficer(td))).map((r) => r.id);

  check(termEndDate("2027-01-01", 2) === "2028-12-31", "tanggal selesai = mulai + masa − 1 hari");

  const t1 = await createTerm(td, { name: "Periode 1", startDate: "2025-01-01", endDate: null });
  const [div] = await td.db.insert(schema.divisions).values({ termId: t1, name: "Media", code: "MD" }).returning();
  const sitiT1 = await assign(t1, siti.memberId, "Admin Website", "bendahara", div!.id);
  await assign(t1, budi.memberId, "Staf Media", "bendahara");
  await assign(t1, boss.memberId, "Sekretaris", "ketua");
  const owner = await person("owner");
  await td.db.insert(schema.users).values({ betterAuthUserId: owner.authId!, memberId: owner.memberId, role: "owner" });
  check((await current()).length === 0, "sebelum diselaraskan belum berlaku");
  check((await roleOf(siti.memberId)) === null, "periode yang belum berlaku tidak memberi akses");

  check((await syncTerms(SLUG)) === t1, "tanggal memuat hari ini: periode berlaku otomatis");
  check((await syncTerms(SLUG)) === null, "diselaraskan lagi: tidak menerapkan dua kali");
  check((await current()).includes(sitiT1), "periode aktif: pengurus berlaku");
  check((await roleOf(siti.memberId)) === "bendahara", "periode mulai berlaku: yang punya akun diberi akses");
  const invites = await td.db.select().from(schema.tenantInvites);
  check(invites.length === 1 && (await roleOf(budi.memberId)) === null, "yang belum punya akun diundang, bukan diberi akses");
  check((await roleOf(boss.memberId)) === "ketua", "peran yang tercatat di periode diterapkan sistem");
  await td.db.update(schema.users).set({ role: "sekretaris" }).where(eq(schema.users.id, bossUser!.id));

  await upsertSetting(td, PJ_CONFIG_KEY, "notif", { keuangan: { enabled: true, targets: [{ type: "officer", officerId: sitiT1 }, { type: "division", divisionId: div!.id }] } });
  const t2 = await createTerm(td, { name: "Periode 2", startDate: "2026-06-01", endDate: "2030-12-31", copyFromId: t1 });
  const copies = await td.db.select().from(schema.divisions).where(eq(schema.divisions.termId, t2));
  check(copies.length === 1 && copies[0]!.name === "Media" && copies[0]!.id !== div!.id, "divisi disalin, bukan dipakai bersama");
  const sitiT2 = await assign(t2, siti.memberId, "Ketua", "ketua", copies[0]!.id);
  await syncTerms(SLUG);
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
  const t3 = await createTerm(td, { name: "Periode 3", startDate: "2031-01-01", endDate: "2032-12-31" });
  const sitiT3 = await assign(t3, siti.memberId, "Ketua", "ketua");
  await mirrorRoleToActiveTerm(td, siti.memberId, null, null);
  const [planned] = await td.db.select().from(schema.officers).where(eq(schema.officers.id, sitiT3));
  check(planned!.accessRole === null, "akses dicabut: rencana peran di Draf ikut hilang");
  const keluar = await person("keluar");
  await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, keluar.memberId));
  const gone = await grantAccess(SLUG, { memberId: keluar.memberId, role: "ketua", customRoleId: null, actor: other });
  check(gone.result === "skipped" && (await roleOf(keluar.memberId)) === null, "bukan anggota cabang: tidak diberi akses");
  // ── Status dari tanggal (ADR-0015) ──
  const statusOf = async (id: string) => (await listTerms(td)).find((x) => x.id === id)!.status;
  const past = await createTerm(td, { name: "Periode 2019–2024", startDate: "2019-01-01", endDate: "2024-12-31" });
  check((await syncTerms(SLUG)) === null && (await statusOf(past)) === "closed" && (await statusOf(t2)) === "active",
    "periode lama langsung jadi arsip, periode berjalan tidak tertimpa");
  check((await statusOf(t3)) === "draft", "periode yang belum mulai: akan datang");
  check((await syncTerms(SLUG, "2031-01-01")) === t3 && (await statusOf(t2)) === "closed", "pada tanggal mulainya periode baru mengambil alih");
  check((await syncTerms(SLUG)) === t2, "tanggal kembali: periode yang memuat hari ini berlaku lagi");
  await syncTerms(SLUG, "2001-01-01");
  check((await current()).length === 0 && (await listTerms(td)).every((x) => x.status !== "active"), "tidak ada periode yang memuat hari itu: tidak ada yang berlaku");
  await syncTerms(SLUG);
  await td.db.update(schema.officers).set({ periodEnd: "2025-01-01" }).where(eq(schema.officers.id, sitiT2));
  check(!(await current()).includes(sitiT2), "masa jabatan lewat: pengurus tidak berlaku");
  await td.db.update(schema.officers).set({ periodEnd: null, periodStart: "2099-01-01" }).where(eq(schema.officers.id, sitiT2));
  check(!(await current()).includes(sitiT2), "masa jabatan belum mulai: belum berlaku");
  await td.db.update(schema.officers).set({ periodStart: "2020-01-01" }).where(eq(schema.officers.id, sitiT2));
  check((await current()).includes(sitiT2), "dalam masa jabatan: berlaku");
  check(overlaps({ startDate: "2019-01-01", endDate: "2024-12-31" }, { startDate: "2024-12-31", endDate: "2029-12-31" })
    && !overlaps({ startDate: "2019-01-01", endDate: "2024-12-31" }, { startDate: "2025-01-01", endDate: "2029-12-31" }), "cek tumpang tindih");
  const legacy = termStatuses([{ id: "lama", startDate: "2020-01-01", endDate: null }, { id: "baru", startDate: "2024-01-01", endDate: null }], "2026-01-01");
  check(legacy.get("baru") === "active" && legacy.get("lama") === "closed", "data lama bertumpuk: yang mulainya paling akhir berlaku");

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

  // ── Staf dari anggota + satu orang satu akun ──
  const withContact = async (name: string, email: string, hasAccount = false) => {
    const p = await person(name, hasAccount);
    const [c] = await db.insert(contacts).values({ email }).returning({ id: contacts.id });
    contactIds.push(c!.id);
    await db.update(members).set({ contactId: c!.id }).where(eq(members.id, p.memberId));
    return p;
  };
  const invite = async (email: string, memberId: string | null = null) => {
    const [row] = await td.db.insert(schema.officerStaff)
      .values({ termId: t2, memberId, name: "Staf Uji", email, position: "Staf", accessRole: "bendahara" }).returning();
    await sendStaffInvite(SLUG, row!.id);
    const tok = (await td.db.select().from(schema.officerStaff).where(eq(schema.officerStaff.id, row!.id)))[0]!.inviteToken!;
    return { row: row!, token: tok };
  };
  const mail = () => `smoke-term-${crypto.randomUUID().slice(0, 8)}@contoh.test`;
  const linked = async (memberId: string) =>
    (await db.select({ a: members.betterAuthUserId }).from(members).where(eq(members.id, memberId)))[0]!.a;

  const luarMail = mail();
  const luar = await withContact("anggota-lain", luarMail);
  await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, luar.memberId)); // anggota IKPM, bukan anggota tenant ini
  const inv1 = await invite(luarMail);
  const acc1 = await acceptStaffInvite({ slug: SLUG, token: inv1.token, sessionEmail: null, sessionUserId: null, createAccount: create });
  check(acc1.success && (await linked(luar.memberId)) === staffAuth, "anggota IKPM di luar tenant: akun disambungkan ke data anggotanya");

  const twin = mail();
  await withContact("kembar-1", twin);
  await withContact("kembar-2", twin);
  const inv2 = await invite(twin);
  const acc2 = await acceptStaffInvite({ slug: SLUG, token: inv2.token, sessionEmail: null, sessionUserId: null, createAccount: create });
  check(!acc2.success, "email dipakai dua anggota: undangan ditolak");

  const lamaMail = mail();
  const lama = await withContact("sudah-berakun", lamaMail, true); // email login-nya berbeda dari email kontak
  const inv3 = await invite(lamaMail);
  const found3 = await findStaffInvite(SLUG, inv3.token);
  check(found3?.hasAccount === true && found3.requiredUserId === lama.authId, "anggota berakun: wajib login dengan akunnya, tidak dibuat akun kedua");

  // Email kontak anggota = email akun orang lain: akun itu tidak boleh mendapat identitas anggota tersebut
  const korban = await person("punya-akun-lain");
  const korbanMail = (await db.select({ email: user.email }).from(user).where(eq(user.id, korban.authId!)))[0]!.email;
  const palsu = await withContact("kontak-pinjam", korbanMail);
  const inv5 = await invite(korbanMail, palsu.memberId);
  const acc5 = await acceptStaffInvite({ slug: SLUG, token: inv5.token, sessionEmail: korbanMail, sessionUserId: korban.authId, createAccount: create });
  await syncStaffAccess(SLUG, korban.authId!, "bendahara", null, palsu.memberId);
  check(!acc5.success && (await roleOf(palsu.memberId)) === null && (await linked(palsu.memberId)) === null,
    "akun orang lain tidak pernah mendapat identitas anggota");

  const bersama = mail();
  const satu = await withContact("bersama-1", bersama);
  await withContact("bersama-2", bersama);
  const inv6 = await invite(bersama, satu.memberId);
  check(!!(await findStaffInvite(SLUG, inv6.token))?.blocked, "email bersama ditolak juga untuk staf pilihan");

  const dariMail = mail();
  const dari = await withContact("staf-anggota", dariMail);
  const data = await staffFromMember(tenantId, dari.memberId);
  check(data?.email === dariMail && (await staffFromMember(tenantId, luar.memberId)) === null, "dari anggota: hanya anggota tenant ini, email dari datanya");
  const inv4 = await invite(dariMail, dari.memberId);
  const acc4 = await acceptStaffInvite({ slug: SLUG, token: inv4.token, sessionEmail: null, sessionUserId: null, createAccount: create });
  const dariAuth = (await linked(dari.memberId))!;
  const dariMay = () => hasDashboardAccess(td, { id: crypto.randomUUID(), role: "bendahara", memberId: dari.memberId, betterAuthUserId: dariAuth });
  check(acc4.success && (await roleOf(dari.memberId)) === "bendahara" && (await dariMay()), "staf anggota: akun tersambung dan dapat akses");
  await td.db.update(schema.officerStaff).set({ isActive: false }).where(eq(schema.officerStaff.id, inv4.row.id));
  check(!(await dariMay()), "staf anggota diberhentikan: akses dashboard hilang");
  check((await linked(dari.memberId)) === dariAuth, "login anggotanya tetap ada");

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
  check((await termEndingWarning(td))!.includes("berakhir"), "peringatan periode berakhir");
  await td.db.update(schema.officerTerms).set({ endDate: null, status: "closed" }).where(eq(schema.officerTerms.id, t2));
  check(!(await may()), "menyala: periode jadi arsip");
  check((await termEndingWarning(td))!.includes("Tidak ada periode"), "peringatan: tidak ada periode berlaku");
  check(await hasDashboardAccess(td, { ...who, role: "owner" }), "menyala: owner tetap bisa masuk");
  await td.db.update(schema.officerTerms).set({ status: "active" }).where(eq(schema.officerTerms.id, t2));
  check(await may(), "menyala: berlaku lagi, akses pulih");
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
  if (contactIds.length) await db.delete(contacts).where(inArray(contacts.id, contactIds));
  if (userIds.length) await db.delete(user).where(inArray(user.id, userIds));
}
console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
