// Uji lepas akun anggota (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-unlink-account.ts
import { and, eq, like } from "drizzle-orm";
import { db, user, account, session, members, contacts, profiles, tenants, tenantMemberships, memberAccountUnlinks, createTenantDb, memberChangeRequests } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
for (const k of Object.keys(process.env)) if (k.startsWith("SMTP_") || k.startsWith("RESEND")) delete process.env[k];

const { auth } = await import("@/lib/auth");
const { canTenantUnlink, unlinkMemberAccount } = await import("@/lib/member-unlink.server");

const SLUG = "pc-ikpm-jogjakarta", LAIN = "forcreator";
const [t1] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, SLUG));
const [t2] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, LAIN));
let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const dibuat: { id: string; contactId: string }[] = [];

async function anggota(nama: string, via: [string, string][] = [[t1!.id, "self"]], berpassword = false) {
  const email = `tes-lepas-${nama}@contoh.test`;
  const akun = await auth.api.signUpEmail({ body: { name: "Uji", email, password: crypto.randomUUID() } });
  if (!berpassword) {
    // Akun hasil Daftar dengan Google: tanpa password
    await db.delete(account).where(eq(account.userId, akun.user.id));
    await db.insert(account).values({ id: crypto.randomUUID(), accountId: `sub-${nama}`, providerId: "google", userId: akun.user.id });
  }
  const [c] = await db.insert(contacts).values({ email, phone: "+628990000001", whatsapp: "+628990000002" }).returning({ id: contacts.id });
  const [m] = await db.insert(members).values({ name: `TES-LEPAS ${nama}`, contactId: c!.id, betterAuthUserId: akun.user.id }).returning({ id: members.id });
  for (const [tenantId, registeredVia] of via)
    await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: registeredVia as "self" });
  dibuat.push({ id: m!.id, contactId: c!.id });
  return { id: m!.id, contactId: c!.id, userId: akun.user.id, email };
}
const baca = async (a: { id: string; contactId: string; userId: string }) => ({
  m: (await db.select().from(members).where(eq(members.id, a.id)))[0]!,
  c: (await db.select().from(contacts).where(eq(contacts.id, a.contactId)))[0]!,
  u: (await db.select().from(user).where(eq(user.id, a.userId)))[0],
});
const lepas = (memberId: string, extra: object = {}) =>
  unlinkMemberAccount({ memberId, reason: "salah klaim", clearPhones: false, actorType: "tenant", actorId: "tes", tenantId: t1!.id, ...extra });

const td = createTenantDb(SLUG);
const [pengurus] = await td.db.select({ id: td.schema.users.id }).from(td.schema.users).limit(1);
try {
  const biasa = await anggota("biasa");
  const otomatis = await anggota("otomatis", [[t1!.id, "admin"], [t2!.id, "auto_pusat"]]);
  const cabangLain = await anggota("cabanglain", [[t1!.id, "self"], [t2!.id, "auto_cabang"]]);
  const buntu = await anggota("buntu", [[t1!.id, "self"], [t2!.id, "auto_pusat"]]);
  const lintas = await anggota("lintas", [[t1!.id, "self"], [t2!.id, "self"]]);
  const impor = await anggota("impor", [[t1!.id, "import"]]);
  const jabat = await anggota("jabat");
  await td.db.insert(td.schema.tenantInvites).values({ memberId: jabat.id, role: "ketua", token: `tes-lepas-${crypto.randomUUID()}`, expiresAt: new Date(Date.now() + 86_400_000), deliveryMethod: "manual", createdBy: pengurus!.id });

  cek("boleh: anggota yang hanya di tenant ini", await canTenantUnlink(t1!.id, biasa.id, "admin"));
  cek("boleh: keanggotaan lain hanya otomatis", await canTenantUnlink(t1!.id, otomatis.id, "admin"));
  cek("ditolak: cabangnya organisasi lain", !(await canTenantUnlink(t1!.id, cabangLain.id, "admin")));
  cek("boleh: daftar sendiri di sini, lainnya otomatis", await canTenantUnlink(t1!.id, buntu.id, "admin"));
  const sandiAda = await anggota("sandi", [[t1!.id, "self"]], true);
  cek("ditolak: akun yang punya password", !(await canTenantUnlink(t1!.id, sandiAda.id, "admin")));
  cek("ditolak juga di dalam transaksi", !(await lepas(sandiAda.id)).ok && !!(await baca(sandiAda)).m.betterAuthUserId);
  const [asal] = await db.select({ ref: tenants.refCabangId }).from(tenants).where(eq(tenants.id, t1!.id));
  const cabang = await anggota("cabangsini", [[t1!.id, "auto_cabang"], [t2!.id, "auto_pusat"]]);
  cek("ditolak: tercatat cabang tetapi cabang utamanya bukan ini", !(await canTenantUnlink(t1!.id, cabang.id, "admin")));
  if (asal?.ref) {
    await db.update(members).set({ primaryCabangRefId: asal.ref }).where(eq(members.id, cabang.id));
    cek("boleh: anggota cabang ini (masuk otomatis)", await canTenantUnlink(t1!.id, cabang.id, "admin"));
  } else console.log("LEWATI anggota cabang: tenant uji belum tertaut ref cabang");
  cek("ditolak: terdaftar sendiri di tenant lain", !(await canTenantUnlink(t1!.id, lintas.id, "admin")));
  cek("ditolak: bukan anggota tenant ini", !(await canTenantUnlink(t2!.id, biasa.id, "admin")));
  cek("ditolak: cuma ditautkan lewat import", !(await canTenantUnlink(t1!.id, impor.id, "admin")));
  cek("ditolak: punya undangan pengurus", !(await canTenantUnlink(t1!.id, jabat.id, "admin")));
  cek("ditolak: akun sendiri", !(await canTenantUnlink(t1!.id, biasa.id, biasa.userId)));

  cek("alasan wajib", !(await lepas(biasa.id, { reason: " " })).ok && !!(await baca(biasa)).m.betterAuthUserId);
  const r = await lepas(biasa.id);
  const s = await baca(biasa);
  cek("sambungan akun diputus", r.ok && s.m.betterAuthUserId === null);
  cek("akun tanpa kaitan lain dihapus beserta sesi", r.ok && r.accountDeleted && !s.u && (await db.select().from(session).where(eq(session.userId, biasa.userId))).length === 0);
  cek("email sama dikosongkan, nomor dipertahankan", s.c.email === null && s.c.phone === "+628990000001");
  const [log] = await db.select().from(memberAccountUnlinks).where(eq(memberAccountUnlinks.memberId, biasa.id));
  cek("tercatat", log?.oldEmail === biasa.email && log.reason === "salah klaim");
  cek("kedua kalinya ditolak", !(await lepas(biasa.id)).ok);

  await db.insert(profiles).values({ name: "Uji", email: lintas.email, phone: "+628990000077", betterAuthUserId: lintas.userId });
  const [req] = await db.insert(memberChangeRequests).values({ memberId: lintas.id, tenantId: t1!.id, requestedBy: "tes", expiresAt: new Date(Date.now() + 86_400_000) }).returning({ id: memberChangeRequests.id });
  const r2 = await lepas(lintas.id, { actorType: "platform", tenantId: undefined, clearPhones: true, newEmail: "Pemilik@Contoh.Test " });
  const s2 = await baca(lintas);
  const google = await db.select().from(account).where(and(eq(account.userId, lintas.userId), eq(account.providerId, "google")));
  cek("akun yang juga akun umum tidak dihapus, Google dicabut", r2.ok && !r2.accountDeleted && !!s2.u && !google.length && s2.m.betterAuthUserId === null);
  cek("nomor dikosongkan bila diminta", s2.c.phone === null && s2.c.whatsapp === null);
  cek("platform bisa memasang email pemilik yang benar", s2.c.email === "pemilik@contoh.test");
  const [sisa] = await db.select().from(memberChangeRequests).where(eq(memberChangeRequests.id, req!.id));
  cek("permintaan perubahan tertunda dibatalkan", sisa?.status === "cancelled");
  const tl = await anggota("tl");
  await lepas(tl.id, { newEmail: "benar-tl@contoh.test" });
  const [logTl] = await db.select().from(memberAccountUnlinks).where(eq(memberAccountUnlinks.memberId, tl.id));
  cek("tenant bisa memasang email pemilik yang benar, tercatat", (await baca(tl)).c.email === "benar-tl@contoh.test" && logTl?.newEmail === "benar-tl@contoh.test");
} finally {
  await td.db.delete(td.schema.tenantInvites).where(like(td.schema.tenantInvites.token, "tes-lepas-%"));
  for (const m of dibuat) {
    await db.delete(memberAccountUnlinks).where(eq(memberAccountUnlinks.memberId, m.id));
    await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, m.id));
    await db.delete(members).where(eq(members.id, m.id));
    await db.delete(contacts).where(eq(contacts.id, m.contactId));
  }
  await db.delete(profiles).where(like(profiles.email, "tes-lepas-%"));
  await db.delete(user).where(like(user.email, "tes-lepas-%"));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
