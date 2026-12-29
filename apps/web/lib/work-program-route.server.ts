import "server-only";

// Penjaga bersama route unggah/unduh Program Kerja (route handler, karena Server Action dibatasi 1 MB).
import { NextRequest, NextResponse } from "next/server";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function routeGate(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  const access = await getTenantAccess(slug);
  if (!access) return null;
  const tc = createTenantDb(slug);
  const scope = await programScope(tc, access.tenantUser);
  return hasProgramAccess(scope) ? { slug, access, tc, scope } : null;
}

/** Unggahan hanya dari halaman kita sendiri, dengan ukuran diketahui sebelum badan dibaca. */
export function checkUpload(req: NextRequest, maxBytes: number) {
  const from = req.headers.get("origin") ?? req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { if (!from || new URL(from).host !== host) return fail("Permintaan ditolak.", 403); } catch { return fail("Permintaan ditolak.", 403); }
  const length = Number(req.headers.get("content-length") ?? "");
  if (!Number.isFinite(length) || length <= 0 || length > maxBytes + 100_000) return fail("Ukuran berkas terlalu besar.", 413);
  return null;
}
