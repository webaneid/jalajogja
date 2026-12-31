"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { isActiveTenant } from "@/lib/tenant-active";
import { signMinutes } from "@/lib/minutes-sign.server";

export async function signMinutesAction(slug: string, token: string, version: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { success: false as const, error: "Anda harus masuk terlebih dahulu." };
  if (!(await isActiveTenant(slug))) return { success: false as const, error: "Tautan tanda tangan tidak berlaku." };
  try {
    const res = await signMinutes(slug, token, session.user.id, version);
    if (res.success) revalidatePath(`/app/${slug}/notulensi`, "layout");
    return res;
  } catch (err) {
    console.error("[signMinutesAction]", (err as { code?: string })?.code ?? (err as Error)?.name);
    return { success: false as const, error: "Gagal menyimpan tanda tangan." };
  }
}
