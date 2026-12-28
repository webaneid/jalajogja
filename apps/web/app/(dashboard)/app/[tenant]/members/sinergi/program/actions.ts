"use server";

// Admin Program Sinergi. Izin mengikuti modul "anggota": edit untuk mengisi, full (delete) untuk menghapus program.

import { revalidatePath } from "next/cache";
import { getTenantAccess } from "@/lib/tenant";
import { canDelete, canEdit } from "@/lib/permissions";
import * as program from "@/lib/sinergi-program.server";

const DENIED = { ok: false as const, error: "Akses ditolak." };

async function access(slug: string, need: "edit" | "delete" = "edit") {
  const a = await getTenantAccess(slug);
  if (!a || !(need === "delete" ? canDelete : canEdit)(a.tenantUser, "anggota")) return null;
  return { id: a.tenant.id, slug: a.tenant.slug, tenantType: a.tenant.tenantType, name: a.tenant.name };
}

const refresh = (slug: string) => revalidatePath(`/app/${slug}/members/sinergi/program`, "layout");

export async function saveProgramAction(slug: string, id: string | null, input: program.ProgramInput) {
  const tenant = await access(slug);
  if (!tenant) return DENIED;
  const res = await program.saveProgram(tenant, id, input);
  if (res.ok) refresh(slug);
  return res;
}

export async function deleteProgramAction(slug: string, id: string) {
  const tenant = await access(slug, "delete");
  if (!tenant) return DENIED;
  const res = await program.deleteProgram(tenant, id);
  if (res.ok) refresh(slug);
  return res;
}

export async function searchMembersAction(slug: string, q: string) {
  const tenant = await access(slug);
  return tenant ? program.searchTenantMembers(tenant, q) : [];
}

export async function memberBusinessesAction(slug: string, memberId: string) {
  const tenant = await access(slug);
  if (!tenant || !program.isUuid(memberId)) return [];
  const { isTenantMember } = await import("@/lib/tenant-membership.server");
  return (await isTenantMember(memberId, tenant)) ? program.businessesOfMember(memberId) : [];
}

export async function saveListingAsAdminAction(slug: string, listingId: string | null, input: program.ListingInput) {
  const tenant = await access(slug);
  if (!tenant) return DENIED;
  const res = await program.saveListing(tenant, { type: "admin" }, listingId, input);
  if (res.ok) refresh(slug);
  return res;
}

export async function moderateListingAction(slug: string, listingId: string, status: "approved" | "hidden") {
  const tenant = await access(slug);
  if (!tenant) return DENIED;
  const res = await program.moderateListing(tenant, listingId, status);
  if (res.ok) refresh(slug);
  return res;
}

export async function removeListingAsAdminAction(slug: string, listingId: string) {
  const tenant = await access(slug);
  if (!tenant) return DENIED;
  const res = await program.removeListing(tenant, { type: "admin" }, listingId);
  if (res.ok) refresh(slug);
  return res;
}

export async function removeInquiryAction(slug: string, id: string) {
  const tenant = await access(slug);
  if (!tenant) return DENIED;
  const res = await program.removeInquiry(tenant, id);
  if (res.ok) refresh(slug);
  return res;
}
