import "server-only";

// Pemeriksaan bersama endpoint Google (masuk & daftar) — docs/arsitektur-login-google.md § 5.
import type { NextRequest } from "next/server";
import { verifyProviderIdToken } from "@better-auth/core/oauth2";
import { auth } from "@/lib/auth";

/** Cegah situs lain memakai peramban korban untuk masuk ke akun milik penyerang. */
export function sameOrigin(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(req.headers.get("origin") ?? "").host === host
      && (req.headers.get("content-type") ?? "").startsWith("application/json");
  } catch {
    return false;
  }
}

/** Identitas dari ID token yang tanda tangannya sah dan emailnya terverifikasi; selain itu null. */
export async function verifyGoogleToken(idToken: string) {
  const context = await auth.$context;
  const google = context.socialProviders.find((p) => p.id === "google");
  // Tanda tangan, penerbit, audiens, dan umur token diperiksa pustaka (fail-closed)
  if (!google || !(await verifyProviderIdToken(google, idToken))) return null;
  const info = await google.getUserInfo({ idToken });
  const email = info?.user.email?.toLowerCase();
  if (!info || !email || info.user.emailVerified !== true) return null;
  // Sejak better-auth 1.7 `info.user` tidak membawa id — kunci akun Google adalah klaim `sub`
  const { hd, sub } = (info.data ?? {}) as { hd?: string; sub?: string };
  if (!sub) return null;
  return {
    sub:   String(sub),
    email,
    name:  info.user.name ?? "",
    // Hanya Gmail dan domain Google Workspace yang kepemilikan emailnya dijamin Google saat ini
    emailAuthoritative: email.endsWith("@gmail.com") || !!hd,
  };
}
export type GoogleProfile = NonNullable<Awaited<ReturnType<typeof verifyGoogleToken>>>;
