"use server";

import { revalidatePath } from "next/cache";
import { getPlatformSession } from "@/lib/platform-auth";
import { decideApplication, type Decision } from "@/lib/tenant-application.server";

export async function decideApplicationAction(id: string, decision: Decision, note: string): Promise<{ error: string | null }> {
  const session = await getPlatformSession();
  if (!session || session.role === "staff") return { error: "Tidak ada akses." };
  if (!["setujui", "perbaikan", "tolak"].includes(decision)) return { error: "Keputusan tidak dikenal." };
  const error = await decideApplication(String(id), decision, String(note ?? ""), session.email);
  revalidatePath("/platform/pengajuan");
  revalidatePath(`/platform/pengajuan/${id}`);
  return { error };
}
