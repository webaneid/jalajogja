"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { decideRequest } from "@/lib/member-change.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function decideChangeAction(slug: string, requestId: string, approve: boolean) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { success: false, error: "Silakan login dulu." };
  if (!UUID.test(requestId)) return { success: false, error: "Permintaan tidak ditemukan." };
  // Hak atas permintaan dibuktikan di decideRequest: anggota yang akunnya = sesi ini
  const result = await decideRequest(session.user.id, requestId, approve === true);
  revalidatePath(`/${slug}/akun`, "layout");
  return result;
}
