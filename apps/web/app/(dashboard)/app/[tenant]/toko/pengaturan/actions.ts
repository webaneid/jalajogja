"use server";

import { createTenantDb, upsertSettings, upsertSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { isReadOnly, canManageUsers, canEdit } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { revalidatePath } from "next/cache";
import type { TokoSettings } from "@/lib/toko-settings";
import { PRODUCT_ARCHIVE_CARD_DESIGN_IDS, type ProductArchiveCardDesignId } from "@/lib/product-archive-card-designs";
import { RAJAONGKIR_COURIER_CODES } from "@/lib/rajaongkir-couriers";

type ActionResult = { error?: string };

export async function saveTokoSettingsAction(
  slug: string,
  values: TokoSettings,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser) || isReadOnly(access.tenantUser, "toko")) return { error: "Akses ditolak." };

  if (values.minKomisiMitra < 0 || values.minKomisiMitra > 100) {
    return { error: "Komisi harus antara 0–100%." };
  }
  if (values.mitraMaxProducts < 0) {
    return { error: "Batas produk tidak boleh negatif." };
  }
  if (values.pickupEnabled && !values.pickupLocationName.trim()) {
    return { error: "Nama Lokasi wajib diisi kalau Ambil Sendiri diaktifkan." };
  }
  if (values.pickupEnabled && !values.pickupAddress.trim()) {
    return { error: "Alamat Lengkap wajib diisi kalau Ambil Sendiri diaktifkan." };
  }
  if (values.autoCancelEnabled && (!Number.isInteger(values.autoCancelDaysAfterDue) || values.autoCancelDaysAfterDue < 1)) {
    return { error: "Durasi auto-cancel minimal 1 hari." };
  }

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "toko", {
    mitra_enabled:      values.mitraEnabled,
    producer_applications_enabled: values.producerApplicationsEnabled === true, // strict boolean — jangan simpan nilai mentah dari klien
    mitra_max_products: values.mitraMaxProducts,
    min_komisi_mitra:   values.minKomisiMitra,
    toko_description:   values.tokoDescription,
    toko_whatsapp:      normalizePhone(values.tokoWhatsapp) ?? "",
    cod_enabled:          values.codEnabled,
    pickup_enabled:       values.pickupEnabled,
    pickup_location_name: values.pickupLocationName,
    pickup_address:       values.pickupAddress,
    pickup_maps_url:      values.pickupMapsUrl,
    auto_cancel_enabled:         values.autoCancelEnabled,
    auto_cancel_days_after_due:  values.autoCancelDaysAfterDue,
  });

  revalidatePath(`/app/${slug}/toko/pengaturan`);
  return {};
}

// ─── Desain Kartu Arsip — docs/arsitektur-product.md ──────────────────────────

export async function saveProductArchiveDesignAction(
  slug:   string,
  design: ProductArchiveCardDesignId,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "toko")) return { error: "Akses ditolak." };

  if (!PRODUCT_ARCHIVE_CARD_DESIGN_IDS.includes(design))
    return { error: "Pilihan desain tidak valid." };

  const tenantDb = createTenantDb(slug);
  await upsertSetting(tenantDb, "product_archive_design", "toko", { design });

  revalidatePath(`/${slug}/produk`);
  revalidatePath(`/app/${slug}/toko/pengaturan`);
  return {};
}

// ─── Logo Kurir untuk label pengiriman — docs/arsitektur-portal-produsen.md § 21 ──────────────────────────
// Disimpan di settings group "toko", key "courier_logos": { [kodeKurir]: urlGambar }. Dibaca buildLabelData (disematkan ke PDF).
// URL HARUS berasal dari penyimpanan publik kita sendiri (MINIO_PUBLIC_URL) — sama dengan batas SSRF di imageToDataUri.
export async function saveCourierLogosAction(
  slug:  string,
  logos: Record<string, string>,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "toko")) return { error: "Akses ditolak." };

  const base = process.env.MINIO_PUBLIC_URL?.replace(/\/$/, "");
  if (!base) return { error: "Penyimpanan gambar belum dikonfigurasi di server." };

  const clean: Record<string, string> = {};
  for (const [code, url] of Object.entries(logos ?? {})) {
    if (!RAJAONGKIR_COURIER_CODES.includes(code)) return { error: `Kurir tidak dikenal: ${code}.` };
    const u = String(url ?? "").trim();
    if (!u) continue; // kosong = tanpa logo
    if (u.length > 500 || !u.startsWith(`${base}/`)) return { error: "Logo harus dipilih dari Media Library." };
    clean[code] = u;
  }

  const tenantDb = createTenantDb(slug);
  await upsertSetting(tenantDb, "courier_logos", "toko", clean);

  revalidatePath(`/app/${slug}/toko/pengaturan`);
  return {};
}
