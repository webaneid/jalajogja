"use server";

import { headers } from "next/headers";
import { redeemActivationCode, CODE_INVALID_MESSAGE, type RedeemResult } from "@/lib/activation-code.server";
import { checkRateLimit } from "@/lib/rate-limit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Publik tanpa login — kode sekali pakai adalah buktinya (ADR-0006)
export async function redeemActivationCodeAction(input: {
  linkId: string; code: string; password: string; email?: string;
}): Promise<RedeemResult> {
  const ip = (await headers()).get("x-real-ip") ?? "unknown";
  if (!checkRateLimit(`aktivasi:${ip}`, 20, 15 * 60_000).allowed)
    return { ok: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  if (!UUID.test(String(input.linkId))) return { ok: false, error: CODE_INVALID_MESSAGE };

  try {
    return await redeemActivationCode({
      linkId: input.linkId,
      code: String(input.code ?? "").slice(0, 40),
      password: String(input.password ?? ""),
      email: input.email ? String(input.email).slice(0, 200) : undefined,
    });
  } catch (err) {
    console.error("[redeemActivationCodeAction]", err);
    return { ok: false, error: "Gagal memproses. Coba lagi." };
  }
}
