import { db, profiles, members, contacts } from "@jalajogja/db";
import { eq, ne, and, or, isNull, inArray, sql } from "drizzle-orm";

// Nomor HP di akun/anggota TIDAK diverifikasi (bisa diketik siapa saja). Dua aturan di file ini menjaganya:
// docs/audit-akun-2026-12.md § 8.

/** Data lama bisa masih berformat 08xxx. */
const bentukNomor = (phone: string) => phone.startsWith("+62") ? [phone, "0" + phone.slice(3)] : [phone];

/** betterAuthUserId semua akun (publik atau anggota) yang memakai nomor ini. */
export async function accountsByPhone(phone: string): Promise<string[]> {
  const forms = bentukNomor(phone);
  const publik = await db
    .select({ id: profiles.betterAuthUserId })
    .from(profiles)
    .where(and(inArray(profiles.phone, forms), isNull(profiles.deletedAt)));
  const anggota = await db
    .select({ id: members.betterAuthUserId })
    .from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(inArray(sql`COALESCE(${contacts.whatsapp}, ${contacts.phone})`, forms));

  const akun = new Set([...publik, ...anggota].map((r) => r.id).filter((id): id is string => !!id));
  return [...akun];
}

/**
 * Pemilik nomor untuk masuk/reset lewat OTP. Null bila tidak ada ATAU nomor dipakai lebih dari satu akun —
 * tidak pernah menebak salah satunya.
 */
export async function findUserByPhone(phone: string): Promise<string | null> {
  const akun = await accountsByPhone(phone);
  return akun.length === 1 ? akun[0]! : null;
}

/** Nomor sudah tercatat pada akun publik atau anggota lain (berakun atau belum)? Wajib dicek sebelum menyimpan nomor. */
export async function phoneTaken(phone: string, except: { memberId?: string; profileId?: string } = {}): Promise<boolean> {
  const forms = bentukNomor(phone);
  const [profile] = await db.select({ id: profiles.id }).from(profiles)
    .where(and(
      or(inArray(profiles.phone, forms), inArray(profiles.whatsapp, forms)),
      except.profileId ? ne(profiles.id, except.profileId) : undefined,
    ))
    .limit(1);
  if (profile) return true;
  const [member] = await db.select({ id: members.id }).from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(and(
      or(inArray(contacts.phone, forms), inArray(contacts.whatsapp, forms)),
      except.memberId ? ne(members.id, except.memberId) : undefined,
    ))
    .limit(1);
  return !!member;
}
