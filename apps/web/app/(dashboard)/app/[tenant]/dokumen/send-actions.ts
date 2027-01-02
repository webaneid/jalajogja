"use server";

import { revalidatePath } from "next/cache";
import type { OrgPick } from "@/components/ui/org-multi-picker";
import { canSendDocuments, saveCategoryTarget, sendDocument } from "@/lib/document-send.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getTenantAccess } from "@/lib/tenant";

const DENIED = { success: false as const, error: "Akses ditolak." };

export async function sendDocumentAction(slug: string, docId: string, pick: OrgPick, locked: boolean) {
  const access = await getTenantAccess(slug);
  if (!access || !canSendDocuments(access)) return DENIED;
  if (!checkRateLimit(`dokumen-kirim:${slug}`, 30, 60 * 60_000).allowed) return { success: false as const, error: "Terlalu sering. Coba lagi nanti." };
  const res = await sendDocument(access, docId, pick, locked === true);
  revalidatePath(`/app/${slug}/dokumen/${docId}`);
  return res;
}

export async function saveCategoryTargetAction(slug: string, categoryId: string, pick: OrgPick) {
  const access = await getTenantAccess(slug);
  if (!access || !canSendDocuments(access)) return DENIED;
  await saveCategoryTarget(slug, categoryId, pick);
  return { success: true as const };
}
