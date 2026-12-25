import "server-only";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { db, refProvinces, refRegencies } from "@jalajogja/db";
import { eq } from "drizzle-orm";
import { getTenantSeoBase } from "./tenant-seo";
import { sameAsLinks } from "./social-url";
import type { OrgInfo } from "./structured-data";

/** Profil organisasi tenant dari Pengaturan (Umum + Kontak & Sosial Media) — semuanya tampil publik di footer. */
export async function getTenantOrgInfo(slug: string): Promise<OrgInfo> {
  const [base, contact] = await Promise.all([
    getTenantSeoBase(slug),
    getSettings(createTenantDb(slug), "contact"),
  ]);
  const addr = (contact.contact_address ?? {}) as { detail?: string; provinceId?: number; regencyId?: number; postalCode?: string };
  const [province, regency] = await Promise.all([
    addr.provinceId ? db.select({ name: refProvinces.name }).from(refProvinces).where(eq(refProvinces.id, addr.provinceId)).limit(1) : [],
    addr.regencyId ? db.select({ name: refRegencies.name }).from(refRegencies).where(eq(refRegencies.id, addr.regencyId)).limit(1) : [],
  ]);
  return {
    name:        base.siteName,
    url:         base.baseUrl,
    description: base.description,
    logoUrl:     base.logoUrl,
    sameAs:      sameAsLinks(contact.socials as Record<string, unknown> | undefined),
    email:       (contact.contact_email as string | undefined) || null,
    telephone:   (contact.contact_phone as string | undefined) || null,
    address:     { street: addr.detail, locality: regency[0]?.name, region: province[0]?.name, postalCode: addr.postalCode },
  };
}
