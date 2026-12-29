"use server";

import { auth } from "@/lib/auth";
import { getCurrentSession } from "@/lib/tenant";
import { acceptStaffInvite } from "@/lib/officer-staff.server";

/** Publik: dibuktikan oleh token yang hanya dikirim ke email staf. */
export async function acceptStaffInviteAction(slug: string, token: string, password?: string) {
  const session = await getCurrentSession();
  if (password !== undefined && (password.length < 8 || password.length > 128))
    return { success: false as const, error: "Password 8–128 karakter." };
  try {
    return await acceptStaffInvite({
      slug, token,
      sessionEmail: session?.user.email ?? null,
      sessionUserId: session?.user.id ?? null,
      createAccount: async (email, name) => {
        if (!password) throw new Error("password kosong");
        const res = await auth.api.signUpEmail({ body: { email, name, password } });
        return res.user.id;
      },
    });
  } catch (e) {
    console.error("[acceptStaffInvite]:", e instanceof Error ? e.message : "unknown");
    return { success: false as const, error: "Gagal menerima undangan. Coba lagi." };
  }
}
