import "server-only";

import { eq, inArray } from "drizzle-orm";
import { db, members, user } from "@jalajogja/db";

/** Akun-akun ini milik anggota IKPM? */
export async function anyIsMember(userIds: string[]): Promise<boolean> {
  if (!userIds.length) return false;
  const [row] = await db.select({ id: members.id }).from(members).where(inArray(members.betterAuthUserId, userIds)).limit(1);
  return !!row;
}

export async function emailIsMember(email: string): Promise<boolean> {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return anyIsMember(rows.map((r) => r.id));
}
