"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db, memberNeeds } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { canonicalizeTerms } from "@/lib/ecosystem-terms.server";
import { isSinergiMember } from "@/lib/sinergi.server";

/** Simpan kebutuhan pribadi. Pemiliknya SELALU dari sesi, tidak pernah dari input. */
export async function saveMyNeedsAction(terms: string[]): Promise<{ success: true } | { success: false; error: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { success: false, error: "Login diperlukan." };
  const identity = await getAkunIdentity(session.user.id);
  if (identity?.type !== "member" || !identity.memberId || !(await isSinergiMember(identity.memberId)))
    return { success: false, error: "Hanya untuk anggota." };

  try {
    const neededTags = await canonicalizeTerms(terms);
    await db.insert(memberNeeds)
      .values({ memberId: identity.memberId, neededTags })
      .onConflictDoUpdate({ target: memberNeeds.memberId, set: { neededTags, updatedAt: new Date() } });
  } catch (err) {
    console.error("[saveMyNeedsAction]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
  revalidatePath("/[tenant]/akun/sinergi", "page");
  return { success: true };
}
