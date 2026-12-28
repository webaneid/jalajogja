export const dynamic = "force-dynamic";
// POST /api/members/export — unduh data anggota (XLSX). Data pribadi: owner/ketua/sekretaris saja,
// wajib menyetujui pernyataan tanggung jawab, dan setiap export dicatat SEBELUM file dikirim.
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, memberExportLogs, user, createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";
import { availableExportGroups, EXPORT_AGREEMENT_VERSION } from "@/lib/member-export-columns";
import { buildMemberExport } from "@/lib/member-export.server";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Permintaan harus berasal dari halaman kita sendiri (cookie sesi tidak boleh dipakai situs lain). */
function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return !!origin && new URL(origin).host === host; } catch { return false; }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Permintaan ditolak.", 403);

  const body = await req.json().catch(() => null) as { slug?: unknown; columns?: unknown; agreement?: unknown } | null;
  if (!body || typeof body.slug !== "string" || !Array.isArray(body.columns)) return fail("Permintaan tidak valid.", 400);

  const access = await getTenantAccess(body.slug);
  if (!access) return fail("Akses ditolak.", 401);
  if (!canManageMembership(access.tenantUser)) return fail("Hanya owner, ketua, atau sekretaris yang bisa mengekspor data anggota.", 403);
  if (body.agreement !== EXPORT_AGREEMENT_VERSION) return fail("Setujui pernyataan tanggung jawab lebih dulu (muat ulang halaman bila perlu).", 400);

  const modules = await getEnabledEkosistemModules(createTenantDb(body.slug));
  const groups = availableExportGroups(access.tenant.tenantType === "forum", modules);
  const allowed = new Set(groups.flatMap((g) => g.columns.map((c) => c.key)));
  const columns = [...new Set(body.columns.filter((c): c is string => typeof c === "string" && allowed.has(c)))];
  if (!columns.length) return fail("Pilih minimal satu kolom.", 400);

  if (!checkRateLimit(`member-export:${access.tenant.id}:${access.userId}`, 10, 60 * 60 * 1000).allowed) {
    return fail("Terlalu sering mengekspor. Coba lagi nanti.", 429);
  }

  try {
    const file = await buildMemberExport({
      tenantId: access.tenant.id, tenantType: access.tenant.tenantType, slug: body.slug, groups, columns,
    });
    const [account] = await db.select({ email: user.email }).from(user).where(eq(user.id, access.userId)).limit(1);
    await db.insert(memberExportLogs).values({
      tenantId: access.tenant.id, tenantSlug: access.tenant.slug, exportedBy: access.userId, exporterEmail: account?.email ?? null,
      columns: file.columns, rowCount: file.rowCount, agreementVersion: EXPORT_AGREEMENT_VERSION,
      ip: req.headers.get("x-real-ip"),
    });
    const date = new Date().toISOString().slice(0, 10);
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="anggota-${access.tenant.slug}-${date}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[export anggota]", e instanceof Error ? e.message : "unknown");
    return fail("Export gagal. Coba lagi.", 500);
  }
}
