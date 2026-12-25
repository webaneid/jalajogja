"use server";

// Keikutsertaan program oleh anggota sendiri. Identitas SELALU dari sesi, bukan dari input.

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { programMember } from "@/lib/sinergi-program-member.server";
import { removeListing, saveListing, type ListingInput } from "@/lib/sinergi-program.server";

const DENIED = { ok: false as const, error: "Akses ditolak." };

async function me(slug: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ? programMember(slug, session.user.id) : null;
}

export async function saveMyListingAction(slug: string, listingId: string | null, input: ListingInput) {
  const ctx = await me(slug);
  if (!ctx) return DENIED;
  const res = await saveListing(ctx.tenant, { type: "member", memberId: ctx.memberId }, listingId, input);
  if (res.ok) revalidatePath(`/${slug}/akun/sinergi/program`);
  return res;
}

export async function removeMyListingAction(slug: string, listingId: string) {
  const ctx = await me(slug);
  if (!ctx) return DENIED;
  const res = await removeListing(ctx.tenant, { type: "member", memberId: ctx.memberId }, listingId);
  if (res.ok) revalidatePath(`/${slug}/akun/sinergi/program`);
  return res;
}
