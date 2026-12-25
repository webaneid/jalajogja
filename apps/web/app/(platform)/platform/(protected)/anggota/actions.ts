"use server";

import { revalidatePath } from "next/cache";
import { getPlatformSession } from "@/lib/platform-auth";
import { unlinkMemberAccount } from "@/lib/member-unlink.server";

export async function platformUnlinkAccountAction(memberId: string, reason: string, clearPhones: boolean, newEmail?: string) {
  const session = await getPlatformSession();
  if (!session || session.role === "staff") return { success: false, error: "Tidak ada akses." };
  try {
    const r = await unlinkMemberAccount({
      memberId, reason: String(reason), clearPhones: clearPhones === true, newEmail: newEmail ? String(newEmail) : undefined,
      actorType: "platform", actorId: session.userId,
    });
    if (!r.ok) return { success: false, error: r.error };
    revalidatePath("/platform/anggota");
    return { success: true };
  } catch (err) {
    console.error("[platformUnlinkAccountAction]", err);
    return { success: false, error: "Gagal melepas akun." };
  }
}
