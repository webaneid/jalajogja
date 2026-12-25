"use server";

// Formulir publik "Sampaikan kebutuhan" — tanpa login, dibatasi laju + kolom jebakan bot.

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db, tenants } from "@jalajogja/db";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { createInquiry, type InquiryInput } from "@/lib/sinergi-program.server";
import { verifyTurnstile } from "@/lib/turnstile.server";

export async function sendProgramInquiryAction(slug: string, input: InquiryInput & { hp_field?: string; token?: string }): Promise<{ ok: boolean; error?: string; hasParticipants?: boolean }> {
  if (typeof slug !== "string" || slug.length > 80 || !input || typeof input !== "object") return { ok: false, error: "Isian tidak valid." };
  if (input.hp_field) return { ok: true }; // bot: pura-pura berhasil
  const ip = getClientIpFromHeaders(await headers());
  // Dua batas: percobaan (longgar) di sini, kiriman tersimpan (ketat) setelah isian lolos
  if (!checkRateLimit(`${ip}:program-attempt`, 20, 3_600_000).allowed) {
    return { ok: false, error: "Terlalu banyak kiriman. Coba lagi beberapa saat." };
  }
  try {
    if (!(await verifyTurnstile(input.token, "program-inquiry"))) {
      return { ok: false, error: "Verifikasi keamanan gagal. Tunggu tanda centang, lalu kirim lagi." };
    }
    const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType, name: tenants.name })
      .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
    if (!tenant) return { ok: false, error: "Tidak ditemukan." };
    const res = await createInquiry(tenant, input, () => checkRateLimit(`${ip}:program-inquiry:${tenant.id}`, 3, 3_600_000).allowed);
    return res.ok ? { ok: true, hasParticipants: res.hasParticipants } : { ok: false, error: res.error };
  } catch (err) {
    // Hanya nama error: pesan lengkapnya memuat data pengunjung
    console.error("[program inquiry]", err instanceof Error ? err.name : "unknown");
    return { ok: false, error: "Gagal mengirim. Coba lagi." };
  }
}
