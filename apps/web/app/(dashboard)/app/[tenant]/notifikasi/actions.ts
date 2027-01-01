"use server";

import { revalidatePath } from "next/cache";
import { createNotice, deleteSent, markAllRead } from "@/lib/notices.server";
import type { NoticeInput } from "@/lib/notice-options";
import { canManageMembership } from "@/lib/permissions";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";

export async function markNoticesReadAction(slug: string) {
  const [access, session] = await Promise.all([getTenantAccess(slug), getCurrentSession()]);
  if (!access || !session?.user) return 0;
  return markAllRead(access, session.user.id);
}

/** Hanya owner/ketua/sekretaris IKPM Pusat yang mengirim ke organisasi lain. */
async function pusatSender(slug: string) {
  const access = await getTenantAccess(slug);
  return access && access.tenant.tenantType === "pusat" && canManageMembership(access.tenantUser) ? access : null;
}

export async function sendNoticeAction(slug: string, input: NoticeInput) {
  const access = await pusatSender(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  const res = await createNotice({ tenantId: access.tenant.id, name: access.tenant.name }, input);
  if (res.success) revalidatePath(`/app/${slug}/notifikasi/kirim`);
  return res;
}

export async function deleteNoticeAction(slug: string, id: string) {
  const access = await pusatSender(slug);
  if (access) await deleteSent(access.tenant.id, id);
}
