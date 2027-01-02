"use server";

import { revalidatePath } from "next/cache";
import { saveEventSynergy } from "@/lib/event-synergy.server";
import type { EventSynergy } from "@/lib/event-synergy";
import { canEdit } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getTenantAccess } from "@/lib/tenant";

export async function saveEventSynergyAction(slug: string, eventId: string, input: EventSynergy) {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "event")) return { success: false as const, error: "Akses ditolak." };
  if (!checkRateLimit(`event-sinergi:${slug}`, 60, 60 * 60_000).allowed)
    return { success: false as const, error: "Terlalu sering. Coba lagi nanti." };
  try {
    const notes = await saveEventSynergy(access, eventId, input);
    revalidatePath(`/app/${slug}/laporan`, "layout");
    return { success: true as const, notes };
  } catch (err) {
    console.error("[saveEventSynergyAction]", (err as Error)?.message);
    return { success: false as const, error: "Event tersimpan, tetapi bagian Sinergi & Laporan gagal disimpan." };
  }
}
