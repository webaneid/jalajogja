"use server";

import { revalidatePath } from "next/cache";
import { createTenantDb, upsertSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { parseTermYears, TERM_YEARS_KEY } from "@/lib/officer-term";

export async function saveTermYearsAction(slug: string, years: number): Promise<{ error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access || !canManageMembership(access.tenantUser)) return { error: "Akses ditolak." };
  const value = parseTermYears(years);
  if (!value) return { error: "Pilih lama masa kepengurusan 1–10 tahun." };

  await upsertSetting(createTenantDb(slug), TERM_YEARS_KEY, "general", value);
  revalidatePath(`/app/${slug}/pengurus/pengaturan`);
  return {};
}
