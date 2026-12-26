"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, memberNeeds } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { isSinergiMember } from "@/lib/sinergi.server";
import { RULE_KEYS } from "@/lib/sinergi-rules";

/** Anggota pemilik sesi — tidak pernah dari input. */
async function sessionMemberId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  const identity = await getAkunIdentity(session.user.id);
  if (identity?.type !== "member" || !identity.memberId) return null;
  return (await isSinergiMember(identity.memberId)) ? identity.memberId : null;
}

/** Sembunyikan satu saran; `null` = tampilkan lagi semuanya. */
export async function setHiddenRuleAction(key: string | null): Promise<void> {
  const memberId = await sessionMemberId();
  if (!memberId || (key !== null && !RULE_KEYS.includes(key))) return;
  const [row] = await db.select({ hidden: memberNeeds.hiddenRules }).from(memberNeeds).where(eq(memberNeeds.memberId, memberId));
  const hiddenRules = key === null ? [] : [...new Set([...(row?.hidden ?? []), key])];
  await db.insert(memberNeeds).values({ memberId, hiddenRules })
    .onConflictDoUpdate({ target: memberNeeds.memberId, set: { hiddenRules, updatedAt: new Date() } });
  revalidatePath("/[tenant]/akun/sinergi", "page");
}
