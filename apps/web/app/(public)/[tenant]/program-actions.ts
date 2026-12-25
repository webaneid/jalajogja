"use server";

// Formulir publik "Sampaikan kebutuhan" — tanpa login, dibatasi laju + kolom jebakan bot.

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db, tenants } from "@jalajogja/db";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { createInquiry, type InquiryInput } from "@/lib/sinergi-program.server";

export async function sendProgramInquiryAction(slug: string, input: InquiryInput & { website?: string }): Promise<{ ok: boolean; error?: string }> {
  if (input?.website) return { ok: true }; // bot: pura-pura berhasil
  const ip = getClientIpFromHeaders(await headers());
  if (!checkRateLimit(`${ip}:program-inquiry`, 3, 3_600_000).allowed) {
    return { ok: false, error: "Terlalu banyak kiriman. Coba lagi beberapa saat." };
  }
  try {
    const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType, name: tenants.name })
      .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
    if (!tenant) return { ok: false, error: "Tidak ditemukan." };
    const res = await createInquiry(tenant, input);
    return res.ok ? { ok: true } : { ok: false, error: res.error };
  } catch (err) {
    console.error("[program inquiry]", err);
    return { ok: false, error: "Gagal mengirim. Coba lagi." };
  }
}
