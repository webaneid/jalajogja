"use server";

import { revalidatePath } from "next/cache";
import { getTenantAccess } from "@/lib/tenant";
import { deleteHistory, saveFoundedYear, saveHistory, type HistoryInput } from "@/lib/officer-history.server";

const DENIED = { success: false as const, error: "Akses ditolak." };

async function run<T extends { success: boolean }>(slug: string, fn: (actor: NonNullable<Awaited<ReturnType<typeof getTenantAccess>>>["tenantUser"]) => Promise<T>) {
  const access = await getTenantAccess(slug);
  if (!access) return DENIED;
  const result = await fn(access.tenantUser);
  if (result.success) revalidatePath(`/app/${slug}/pengurus`, "layout");
  return result;
}

export async function saveHistoryAction(slug: string, input: HistoryInput) {
  return run(slug, (actor) => saveHistory(slug, actor, input));
}

export async function deleteHistoryAction(slug: string, id: string) {
  return run(slug, (actor) => deleteHistory(slug, actor, id));
}

export async function saveFoundedYearAction(slug: string, year: number | null) {
  return run(slug, (actor) => saveFoundedYear(slug, actor, year));
}
