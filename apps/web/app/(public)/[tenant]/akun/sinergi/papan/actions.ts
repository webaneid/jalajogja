"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { getBoardTenant } from "@/lib/need-board-tenant.server";
import { changeOwnPost, createPost, reportPost, type NewPost } from "@/lib/need-board.server";

type Result = { success: true } | { success: false; error: string };

/** Anggota dari sesi + tenant aktif. Keanggotaan diperiksa lagi di lib. */
async function context(slug: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  const identity = await getAkunIdentity(session.user.id);
  if (identity?.type !== "member" || !identity.memberId) return null;
  const tenant = await getBoardTenant(slug);
  return tenant ? { tenantId: tenant.id, memberId: identity.memberId } : null;
}

async function run(slug: string, fn: (tenantId: string, memberId: string) => Promise<Result>): Promise<Result> {
  const ctx = await context(String(slug));
  if (!ctx) return { success: false, error: "Hanya untuk anggota." };
  try {
    const res = await fn(ctx.tenantId, ctx.memberId);
    if (res.success) revalidatePath("/[tenant]/akun/sinergi/papan", "page");
    return res;
  } catch (err) {
    console.error("[papan kebutuhan]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
}

export async function createPostAction(slug: string, input: NewPost): Promise<Result> {
  return run(slug, (t, m) => createPost(t, m, input));
}
export async function changeOwnPostAction(slug: string, postId: string, action: "close" | "extend"): Promise<Result> {
  return run(slug, (t, m) => changeOwnPost(t, m, String(postId), action === "extend" ? "extend" : "close"));
}
export async function reportPostAction(slug: string, postId: string): Promise<Result> {
  return run(slug, (t, m) => reportPost(t, m, String(postId)));
}
