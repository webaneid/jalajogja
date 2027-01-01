"use server";

import { revalidatePath } from "next/cache";
import { createNotice, deleteSent } from "@/lib/notices.server";
import type { NoticeInput } from "@/lib/notice-options";
import { getPlatformSession } from "@/lib/platform-auth";

async function allowed() {
  const session = await getPlatformSession();
  return !!session && session.role !== "staff";
}

export async function sendPlatformNoticeAction(input: NoticeInput) {
  if (!(await allowed())) return { success: false, error: "Tidak ada akses." };
  const res = await createNotice({ tenantId: null, name: "Jalakarta" }, input);
  if (res.success) revalidatePath("/platform/pengumuman");
  return res;
}

export async function deletePlatformNoticeAction(id: string) {
  if (await allowed()) await deleteSent(null, id);
}
