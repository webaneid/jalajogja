// Uji kirim ulang undangan pengurus (DB LOKAL, tanpa mengirim email sungguhan).
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-invite-resend.ts
process.env.SMTP_HOST = ""; // jangan pernah kirim email dari uji
import { randomUUID } from "node:crypto";
import { eq, like, inArray } from "drizzle-orm";
import { db, tenants, members, contacts, tenantMemberships, createTenantDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const { createOfficerInvite, resendOfficerInvite, inviteEmailChanged } = await import("@/lib/officer-invite.server");

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

cek("huruf besar/spasi bukan perubahan", !inviteEmailChanged("A@x.test", " a@x.test "));
cek("email beda = berubah", inviteEmailChanged("a@x.test", "b@x.test"));
cek("baru punya email = berubah", inviteEmailChanged(null, "b@x.test"));
cek("dua-duanya kosong = tidak", !inviteEmailChanged(null, ""));

const slug = "pc-ikpm-jogjakarta";
const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
const t = createTenantDb(slug);
const [pengurus] = await t.db.select({ id: t.schema.users.id }).from(t.schema.users).limit(1);
let contactId = "", memberId = "", inviteId = "";
try {
  const [c] = await db.insert(contacts).values({ email: "lama@contoh.test" }).returning({ id: contacts.id });
  contactId = c!.id;
  const [m] = await db.insert(members).values({ name: "TES-UNDANG satu", contactId, memberNumber: "TES-UNDANG-1" }).returning({ id: members.id });
  memberId = m!.id;
  await db.insert(tenantMemberships).values({ tenantId: tenant!.id, memberId, status: "active", registeredVia: "admin" });

  const awal = await createOfficerInvite({ slug, memberId, role: "bendahara", customRoleId: null, createdBy: pengurus!.id, deliveryMethod: "email" });
  inviteId = awal.inviteId;
  await db.update(contacts).set({ email: "baru@contoh.test" }).where(eq(contacts.id, contactId));

  const ulang = await resendOfficerInvite({ tenant: tenant!, inviteId, createdBy: pengurus!.id });
  const [row] = await t.db.select().from(t.schema.tenantInvites).where(eq(t.schema.tenantInvites.id, inviteId));
  cek("berhasil", ulang.success === true);
  cek("email ikut yang baru", row!.email === "baru@contoh.test");
  cek("link lama mati (token baru)", row!.token !== awal.token);
  cek("peran tetap, masih tertunda", row!.role === "bendahara" && !row!.acceptedAt);

  // dua baris untuk satu anggota: yang diklik yang harus berubah
  const [dobel] = await t.db.insert(t.schema.tenantInvites)
    .values({ memberId, role: "bendahara", token: randomUUID(), expiresAt: new Date(Date.now() + 86_400_000) })
    .returning();
  await resendOfficerInvite({ tenant: tenant!, inviteId: dobel!.id, createdBy: pengurus!.id });
  const [sesudah] = await t.db.select().from(t.schema.tenantInvites).where(eq(t.schema.tenantInvites.id, dobel!.id));
  cek("baris yang diklik yang diperbarui", sesudah!.token !== dobel!.token);
  await t.db.delete(t.schema.tenantInvites).where(eq(t.schema.tenantInvites.id, dobel!.id));

  cek("id ngawur ditolak", (await resendOfficerInvite({ tenant: tenant!, inviteId: "bukan-uuid", createdBy: pengurus!.id })).success === false);
  const [lain] = await db.select().from(tenants).where(eq(tenants.slug, "forcreator")).limit(1);
  cek("tenant lain tak menemukan undangan ini", (await resendOfficerInvite({ tenant: lain!, inviteId, createdBy: pengurus!.id })).success === false);

  await db.update(members).set({ memberNumber: null }).where(eq(members.id, memberId));
  cek("tak lagi memenuhi syarat → ditolak", (await resendOfficerInvite({ tenant: tenant!, inviteId, createdBy: pengurus!.id })).success === false);
  await db.update(members).set({ memberNumber: "TES-UNDANG-1" }).where(eq(members.id, memberId));

  await t.db.update(t.schema.tenantInvites).set({ acceptedAt: new Date() }).where(eq(t.schema.tenantInvites.id, inviteId));
  cek("yang sudah diterima ditolak", (await resendOfficerInvite({ tenant: tenant!, inviteId, createdBy: pengurus!.id })).success === false);
} finally {
  if (inviteId) await t.db.delete(t.schema.tenantInvites).where(eq(t.schema.tenantInvites.id, inviteId));
  await db.delete(members).where(like(members.name, "TES-UNDANG %"));
  if (contactId) await db.delete(contacts).where(inArray(contacts.id, [contactId]));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
