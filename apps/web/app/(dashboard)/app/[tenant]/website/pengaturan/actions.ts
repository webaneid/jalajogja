"use server";

import { canEdit } from "@/lib/permissions";
import { createTenantDb, upsertSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { revalidatePath } from "next/cache";
import { sanitizeNavMenu, type NavMenu } from "@/lib/nav-menu";
import type { HeaderDesignId } from "@/lib/header-designs";
import type { FooterDesignId } from "@/lib/footer-designs";

async function canEditWebsite(slug: string) {
  const access = await getTenantAccess(slug);
  return !!access && canEdit(access.tenantUser, "website");
}

export async function saveHomepageAction(slug: string, homepageSlug: string) {
  if (!(await canEditWebsite(slug))) return { success: false, error: "Akses ditolak." };
  await upsertSetting(createTenantDb(slug), "homepage_slug", "website", String(homepageSlug).slice(0, 200));
  revalidatePath(`/app/${slug}/website/pengaturan`);
  revalidatePath(`/${slug}`);
  return { success: true };
}

export async function saveNavMenuAction(slug: string, navMenu: NavMenu) {
  if (!(await canEditWebsite(slug))) return { success: false, error: "Akses ditolak." };
  const nav = sanitizeNavMenu(navMenu);
  if ("error" in nav) return { success: false, error: nav.error };

  await upsertSetting(createTenantDb(slug), "nav_menu", "website", nav.menu);
  revalidatePath(`/app/${slug}/website/pengaturan/menu`);
  revalidatePath(`/${slug}`, "layout");
  return { success: true };
}

export async function saveDesignSettingsAction(
  slug: string,
  data: { headerDesign: HeaderDesignId; footerDesign: FooterDesignId }
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "website"))) return { success: false, error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);

  await Promise.all([
    upsertSetting(tenantClient, "header_design", "display", data.headerDesign),
    upsertSetting(tenantClient, "footer_design", "display", data.footerDesign),
  ]);

  revalidatePath(`/app/${slug}/website/pengaturan`);
  revalidatePath(`/${slug}`);
  return { success: true };
}
