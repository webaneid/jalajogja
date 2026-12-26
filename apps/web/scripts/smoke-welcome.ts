// Uji lokal: pesan sambutan sekali saja, tenant palsu diabaikan. Hanya DB lokal.
import { eq } from "drizzle-orm";
import { db, members, contacts } from "@jalajogja/db";
import { notifyProfileCompleted } from "../lib/member-welcome.server";
if (!(process.env.DATABASE_URL ?? "").includes("localhost")) throw new Error("hanya DB lokal");
let gagal = 0;
const cek = (n: string, ok: boolean) => { console.log(ok ? "LULUS " : "GAGAL ", n); if (!ok) gagal++; };
const [c] = await db.insert(contacts).values({ email: `uji-welcome-${Date.now()}@contoh.test` }).returning({ id: contacts.id });
const [m] = await db.insert(members).values({ name: "Uji Welcome", contactId: c!.id }).returning({ id: members.id });
const tanda = async () => (await db.select({ at: members.welcomeSentAt }).from(members).where(eq(members.id, m!.id)))[0]!.at;
try {
  await notifyProfileCompleted(m!.id, "tenant-tidak-ada");
  cek("tenant palsu diabaikan", !(await tanda()));
  await notifyProfileCompleted(m!.id, "pc-ikpm-jogjakarta");
  const pertama = await tanda();
  cek("ditandai terkirim", !!pertama);
  await notifyProfileCompleted(m!.id, "forbis");
  cek("tidak dikirim dua kali", String(await tanda()) === String(pertama));
} finally {
  await new Promise((r) => setTimeout(r, 1500));
  await db.delete(members).where(eq(members.id, m!.id));
  await db.delete(contacts).where(eq(contacts.id, c!.id));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS"); process.exit(gagal ? 1 : 0);
