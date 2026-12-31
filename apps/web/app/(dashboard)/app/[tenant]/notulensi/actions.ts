"use server";

import { revalidatePath } from "next/cache";
import { addGuest, deleteMinutes, minutesAccess, saveMinutes, searchPeople } from "@/lib/minutes.server";
import type { MinutesInput } from "@/lib/minutes";
import { cancelSignatures, shareLink, signLink } from "@/lib/minutes-sign.server";
import type { MinutesSignRole } from "@jalajogja/db";

const DENIED = { success: false as const, error: "Anda tidak berhak." };

// Hanya kode galat: pesan lengkap query bisa memuat isi rapat
const log = (tag: string, err: unknown) => console.error(tag, (err as { code?: string })?.code ?? (err as Error)?.name);

function refresh(slug: string) {
  revalidatePath(`/app/${slug}/notulensi`, "layout");
  revalidatePath(`/app/${slug}/laporan`, "layout");
}

export async function saveMinutesAction(slug: string, id: string | null, input: MinutesInput) {
  const access = await minutesAccess(slug);
  if (!access) return DENIED;
  try {
    const res = await saveMinutes(slug, access, id, input);
    if (res.success) refresh(slug);
    return res;
  } catch (err) {
    log("[saveMinutesAction]", err);
    return { success: false as const, error: "Gagal menyimpan." };
  }
}

export async function deleteMinutesAction(slug: string, id: string) {
  const access = await minutesAccess(slug);
  if (!access) return DENIED;
  try {
    const res = await deleteMinutes(slug, access, id);
    if (res.success) refresh(slug);
    return res;
  } catch (err) {
    log("[deleteMinutesAction]", err);
    return { success: false as const, error: "Gagal menghapus." };
  }
}

export async function searchPeopleAction(slug: string, q: string) {
  const access = await minutesAccess(slug);
  return access?.canWrite ? searchPeople(slug, access, q) : [];
}

export async function addGuestAction(slug: string, input: { name: string; title: string; organization: string }) {
  const access = await minutesAccess(slug);
  if (!access?.canWrite) return DENIED;
  try {
    return await addGuest(slug, input);
  } catch (err) {
    log("[addGuestAction]", err);
    return { success: false as const, error: "Gagal menyimpan tamu." };
  }
}

export async function signLinkAction(slug: string, id: string, role: MinutesSignRole) {
  const access = await minutesAccess(slug);
  if (!access) return DENIED;
  try {
    return await signLink(slug, access, id, role);
  } catch (err) {
    log("[signLinkAction]", err);
    return { success: false as const, error: "Gagal membuat tautan." };
  }
}

export async function cancelSignaturesAction(slug: string, id: string) {
  const access = await minutesAccess(slug);
  if (!access) return DENIED;
  try {
    const res = await cancelSignatures(slug, access, id);
    if (res.success) refresh(slug);
    return res;
  } catch (err) {
    log("[cancelSignaturesAction]", err);
    return { success: false as const, error: "Gagal membatalkan." };
  }
}

export async function shareLinkAction(slug: string, id: string) {
  const access = await minutesAccess(slug);
  if (!access) return DENIED;
  try {
    return await shareLink(slug, access, id);
  } catch (err) {
    log("[shareLinkAction]", err);
    return { success: false as const, error: "Gagal membuat tautan." };
  }
}
