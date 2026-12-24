"use server";

import { revalidatePath } from "next/cache";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { removePost } from "@/lib/need-board.server";

export async function removeNeedPostAction(slug: string, postId: string): Promise<void> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "anggota")) return;
  await removePost(access.tenant.id, String(postId));
  revalidatePath(`/app/${slug}/ekosistem/sinergi`);
}
