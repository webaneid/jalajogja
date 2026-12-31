// Uji pesan pendaftaran (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-register-messages.ts
import { eq, sql } from "drizzle-orm";
import { db, members, contacts, tenants, tenantMemberships } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
const lib = await import("@/lib/account-exists.server");

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const [t] = await db.select().from(tenants).where(eq(tenants.slug, "forcreator"));
const uid = "tes-daftar-1", email = "tes-daftar-1@tes.local", phone = "+628990000111";
let memberId = "", contactId = "";
try {
  await db.execute(sql`insert into "user" (id, name, email, email_verified, created_at, updated_at) values (${uid}, 'TES DAFTAR', ${email}, true, now(), now())`);
  const [c] = await db.insert(contacts).values({ email, phone }).returning({ id: contacts.id });
  contactId = c!.id;
  const [m] = await db.insert(members).values({ name: "TES-DAFTAR", betterAuthUserId: uid, contactId }).returning({ id: members.id });
  memberId = m!.id;
  await db.insert(tenantMemberships).values({ tenantId: t!.id, memberId, status: "active", registeredVia: "self", forumStatus: "active" });

  const sinkron = await lib.registrationConflict(email, [phone]);
  cek("email + nomor sama: menyebut platform tempat terdaftar", !!sinkron?.sync && sinkron.error.includes(`platform ${t!.name}`) && sinkron.error.includes("tidak perlu mendaftar ulang"));
  const salahNomor = await lib.registrationConflict(email, ["+628990000999"]);
  cek("email cocok, nomor salah: tidak sinkron", salahNomor?.sync === false && salahNomor.error.startsWith("Email sudah terdaftar") && salahNomor.error.includes("tidak sinkron"));
  const salahEmail = await lib.registrationConflict("lain@tes.local", [phone]);
  cek("nomor cocok, email salah: tidak sinkron", salahEmail?.sync === false && salahEmail.error.startsWith("Nomor WhatsApp sudah terdaftar"));
  cek("nama platform tidak disebut bila hanya nomor yang cocok", !salahEmail?.error.includes(t!.name));
  cek("keduanya baru: tidak ada konflik", (await lib.registrationConflict("baru@tes.local", ["+628990000888"])) === null);
  cek("nomor admin tenant tak dikenal = kosong", (await lib.adminWhatsapp("tidak-ada")) === null);
} finally {
  if (memberId) { await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, memberId)); await db.delete(members).where(eq(members.id, memberId)); }
  if (contactId) await db.delete(contacts).where(eq(contacts.id, contactId));
  await db.execute(sql`delete from "user" where id = ${uid}`);
}
console.log(gagal ? `${gagal} GAGAL` : "Semua lulus");
process.exit(gagal ? 1 : 0);
