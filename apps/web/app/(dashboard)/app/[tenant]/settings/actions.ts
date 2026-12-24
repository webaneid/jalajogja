"use server";

import { isAssignableRole, INVALID_ROLE_MESSAGE } from "@/lib/permissions";
import { mayAttachLogin, LOGIN_CREATE_DENIED_MESSAGE } from "@/lib/member-access.server";
import { getTenantAccess } from "@/lib/tenant";
import { canManageUsers } from "@/lib/permissions";
import { createTenantDb, db, tenants, members, tenantMemberships, contacts, refProvinces, refRegencies, refDistricts, refVillages } from "@jalajogja/db";
import { upsertSettings, upsertSetting, getSetting, deleteSetting } from "@jalajogja/db";
import { eq, and, isNull } from "drizzle-orm";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { Level, Module } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { isValidEmailAddress } from "@/lib/mail";
import { FORUM_MEMBERSHIP_NUMBER_FORMATS, type ForumMembershipNumberFormat } from "@/lib/forum-membership-number";
import { isValidWhatsappGroupUrl, WHATSAPP_GROUP_SETTING_KEY } from "@/lib/whatsapp-group";
import {
  TRACKING_SETTING_KEYS, TRACKING_FIELD_ERRORS, normalizeTrackingValue, type TrackingField,
} from "@/lib/tracking-ids";
import { sanitizePjConfig, PJ_CONFIG_KEY, PJ_MODULES } from "@/lib/pj-config";
import {
  isPjDigestTemplateKey, pjTemplateRequiresUrl, PJ_DIGEST_TEMPLATE_MAX_LENGTH, PJ_DIGEST_TEMPLATE_SETTING_KEY,
} from "@/lib/pj-digest-templates";

type ActionResult = { error?: string };
type StrictActionResult = { success: true } | { success: false; error: string };
type InviteResult = { success: true; inviteId: string; token: string; emailedTo?: string } | { success: false; error: string };
export type CustomRoleResult = { success: true; id: string } | { success: false; error: string };

export type InviteFormData = {
  memberId:       string;
  role:           "ketua" | "sekretaris" | "bendahara" | "custom";
  customRoleId?:  string;
  deliveryMethod: "manual" | "email";
};

export type CustomRoleFormData = {
  name:         string;
  description?: string;
  permissions:  Record<Module, Level>;
};

// ── Umum ──────────────────────────────────────────────────────────────────────
// Toggle modul ekosistem (Usaha/Pesantren/Profesional) TIDAK LAGI ditulis di sini sejak modul
// Ekosistem dibangun (2026-08-07) — lihat saveEkosistemModulesAction di
// app/(dashboard)/app/[tenant]/ekosistem/actions.ts. Group storage juga pindah "general" →
// "ekosistem" (migration 0061).
export async function saveGeneralSettingsAction(
  slug: string,
  values: {
    siteName:        string;
    tagline:         string;
    siteDescription: string;
    logoUrl:         string;
    footerLogoUrl?:  string;
    faviconUrl:      string;
    timezone:        string;
    language:        string;
    currency:        string;
  }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "general", {
    site_name:        values.siteName,
    tagline:          values.tagline,
    site_description: values.siteDescription,
    logo_url:         values.logoUrl,
    footer_logo_url:  values.footerLogoUrl ?? "",
    favicon_url:      values.faviconUrl,
    timezone:         values.timezone,
    language:         values.language,
    currency:         values.currency,
  });

  return {};
}

// ── Domain ────────────────────────────────────────────────────────────────────
// Data domain disimpan ke public.tenants (bukan settings table)
export async function saveDomainSettingsAction(
  slug: string,
  values: {
    subdomain: string;
    customDomain: string;
  }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  // Validasi format custom domain jika diisi
  if (values.customDomain) {
    const domainRegex = /^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i;
    if (!domainRegex.test(values.customDomain)) {
      return { error: "Format domain tidak valid. Contoh: ikpm.or.id" };
    }
  }

  // Baca status existing agar tidak overwrite `active` yang sudah valid
  const [existing] = await db
    .select({ customDomain: tenants.customDomain, customDomainStatus: tenants.customDomainStatus })
    .from(tenants)
    .where(eq(tenants.id, access.tenant.id))
    .limit(1);

  const newDomain    = values.customDomain || null;
  const domainChanged = existing?.customDomain !== newDomain;
  const wasActive    = existing?.customDomainStatus === "active";

  // Tentukan status baru:
  // - dikosongkan → none
  // - domain sama dan sudah active → pertahankan active (tidak trigger ulang verifikasi)
  // - domain baru / berubah → pending (akan trigger verifikasi)
  let newStatus: "none" | "pending" | "active";
  if (!newDomain) {
    newStatus = "none";
  } else if (wasActive && !domainChanged) {
    newStatus = "active";
  } else {
    newStatus = "pending";
  }

  await db
    .update(tenants)
    .set({
      subdomain:             values.subdomain || null,
      customDomain:          newDomain,
      customDomainStatus:    newStatus,
      customDomainVerifiedAt: newDomain ? undefined : null,
      updatedAt:             new Date(),
    })
    .where(eq(tenants.id, access.tenant.id));

  // Trigger verifikasi DNS hanya jika domain berubah atau belum active
  if (newDomain && (domainChanged || !wasActive)) {
    void triggerDomainVerification();
  }

  return {};
}

async function triggerDomainVerification() {
  try {
    const internalUrl =
      process.env.APP_INTERNAL_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";
    const secret = process.env.CRON_SECRET;
    await fetch(`${internalUrl}/api/cron/verify-domains`, {
      headers: secret ? { Authorization: `Bearer ${secret}` } : {},
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Ignore — cron tetap jalan terjadwal sebagai fallback
  }
}

// ── Kontak & Sosial Media ─────────────────────────────────────────────────────
export async function saveContactSettingsAction(
  slug: string,
  values: {
    contactEmail:    string;
    contactPhone:    string;
    contactWhatsapp: string;
    contactAddress: {
      provinceId?: number;
      regencyId?:  number;
      districtId?: number;
      villageId?:  number;
      detail:      string;
      postalCode:  string;
    };
    socials: Record<string, string>;
  }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  // Resolve nama wilayah dari IDs untuk display di footer
  const { provinceId, regencyId, districtId, villageId } = values.contactAddress;
  const [province, regency, district, village] = await Promise.all([
    provinceId ? db.select({ name: refProvinces.name }).from(refProvinces).where(eq(refProvinces.id, provinceId)).limit(1).then(r => r[0]?.name ?? null) : null,
    regencyId  ? db.select({ name: refRegencies.name }).from(refRegencies).where(eq(refRegencies.id, regencyId)).limit(1).then(r => r[0]?.name ?? null) : null,
    districtId ? db.select({ name: refDistricts.name }).from(refDistricts).where(eq(refDistricts.id, districtId)).limit(1).then(r => r[0]?.name ?? null) : null,
    villageId  ? db.select({ name: refVillages.name }).from(refVillages).where(eq(refVillages.id, villageId)).limit(1).then(r => r[0]?.name ?? null) : null,
  ]);

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "contact", {
    contact_email:    values.contactEmail,
    contact_phone:    normalizePhone(values.contactPhone) ?? "",
    contact_whatsapp: normalizePhone(values.contactWhatsapp) ?? "",
    contact_address: {
      ...values.contactAddress,
      provinceName: province,
      regencyName:  regency,
      districtName: district,
      villageName:  village,
    },
    socials: values.socials,
  });

  return {};
}

// ── Pembayaran: Rekening Bank ─────────────────────────────────────────────────
export async function savePaymentAccountsAction(
  slug: string,
  bankAccounts: Array<{
    id: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
    categories: string[];
  }>
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "payment", { bank_accounts: bankAccounts });
  return {};
}

// ── Pembayaran: QRIS ──────────────────────────────────────────────────────────
export async function saveQrisAccountsAction(
  slug: string,
  qrisAccounts: Array<{
    id: string;
    name: string;
    imageUrl: string;
    categories: string[];
    isDynamic: boolean;
    emvPayload?: string;
    merchantName?: string;
    merchantCity?: string;
  }>
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "payment", { qris_accounts: qrisAccounts });
  return {};
}

// ── Pembayaran: Gateway Config ────────────────────────────────────────────────
export async function saveGatewayConfigAction(
  slug: string,
  values: {
    midtrans?: { serverKey: string; clientKey: string; isSandbox: boolean };
    xendit?:   { apiKey: string };
    ipaymu?:   { va: string; apiKey: string };
  }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  const entries: Record<string, unknown> = {};
  if (values.midtrans !== undefined) entries.midtrans = values.midtrans;
  if (values.xendit   !== undefined) entries.xendit   = values.xendit;
  if (values.ipaymu   !== undefined) entries.ipaymu   = values.ipaymu;

  await upsertSettings(tenantDb, "payment", entries);
  return {};
}

// ── Pembayaran: Kode Unik Transaksi ───────────────────────────────────────────
export async function saveUniqueCodeSettingAction(
  slug: string,
  enabled: boolean
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "payment", { unique_code_enabled: enabled });
  return {};
}

// ── Tampilan ──────────────────────────────────────────────────────────────────
export async function saveDisplaySettingsAction(
  slug: string,
  values: {
    primaryColor:   string;
    secondaryColor: string;
    font:           string;
    headingFont:    string;
    footerText:     string;
  }
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "display", {
    primary_color:   values.primaryColor,
    secondary_color: values.secondaryColor,
    font:            values.font,
    heading_font:    values.headingFont,
    footer_text:     values.footerText,
  });

  return {};
}

// ── Email / SMTP ──────────────────────────────────────────────────────────────
// Password SMTP dienkripsi at-rest (lib/secret-box.server.ts) dan TIDAK PERNAH dikirim balik ke
// browser. Kolom password kosong saat simpan/tes = pertahankan nilai tersimpan.
// docs/arsitektur-notifikasi-email.md § 6.
type SmtpFormValues = {
  host: string;
  port: number;
  user: string;
  password: string;
  fromName: string;
  fromEmail: string;
};

// Host harus nama domain publik. Menolak nama service internal Docker (postgres, minio — tanpa titik),
// localhost, *.local/*.internal, dan IP literal privat/loopback — cegah tombol "Tes" dipakai memindai
// jaringan internal VPS (SSRF). Catatan: DNS rebinding tidak tertutup penuh oleh cek string ini.
function isDisallowedSmtpHost(raw: string): boolean {
  const h = raw.trim().toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(h) || !h.includes(".")) return true;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return true;
  }
  return false;
}

// "Password kosong = pertahankan" HANYA berlaku bila host & user tidak berubah — kalau tidak, admin
// lain bisa mengarahkan host ke server miliknya dan memancing server mengirim password tersimpan.
function keepsSameCredentialTarget(
  existing: { host?: string; user?: string } | null,
  v: SmtpFormValues,
): boolean {
  return !!existing
    && (existing.host ?? "").trim().toLowerCase() === v.host.trim().toLowerCase()
    && (existing.user ?? "").trim() === v.user.trim();
}

function validateSmtpForm(v: SmtpFormValues): string | null {
  if (!v.host.trim() || !v.user.trim()) return "Host dan username SMTP wajib diisi.";
  if (isDisallowedSmtpHost(v.host)) return "Host SMTP harus berupa nama domain server email publik (mis. smtp.gmail.com).";
  if (!Number.isInteger(v.port) || v.port < 1 || v.port > 65535) return "Port tidak valid.";
  if (/[\r\n]/.test(v.host + v.user + v.fromName + v.fromEmail)) return "Input mengandung karakter tidak valid.";
  if (v.fromEmail.trim() && !isValidEmailAddress(v.fromEmail.trim())) return "Email pengirim tidak valid.";
  return null;
}

export async function saveSmtpConfigAction(
  slug: string,
  values: SmtpFormValues,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const invalid = validateSmtpForm(values);
  if (invalid) return { error: invalid };

  const { isSecretKeyConfigured, encryptSecret } = await import("@/lib/secret-box.server");
  if (!isSecretKeyConfigured()) {
    return { error: "Server belum siap menyimpan kredensial dengan aman (SMTP_ENCRYPTION_KEY belum diset). Hubungi admin platform." };
  }

  const tenantDb = createTenantDb(slug);
  let storedPassword: string;
  if (values.password) {
    storedPassword = encryptSecret(values.password);
  } else {
    const existing = await getSetting<{ host?: string; user?: string; password?: string }>(tenantDb, "smtp_config", "mail");
    if (!existing?.password) return { error: "Password SMTP wajib diisi." };
    if (!keepsSameCredentialTarget(existing, values)) {
      return { error: "Host atau username berubah — isi ulang password SMTP." };
    }
    storedPassword = existing.password; // pertahankan (sudah terenkripsi)
  }

  await upsertSettings(tenantDb, "mail", {
    smtp_config: {
      host:      values.host.trim(),
      port:      values.port,
      user:      values.user.trim(),
      password:  storedPassword,
      fromName:  values.fromName.trim(),
      fromEmail: values.fromEmail.trim(),
    },
  });
  revalidatePath(`/app/${slug}/settings/email`);
  return {};
}

/**
 * Kirim email test pakai konfigurasi SMTP yang SEDANG DIISI di form (bukan yang
 * tersimpan di DB) — supaya admin bisa cek sebelum klik Simpan. Password kosong = pakai
 * yang tersimpan (didekripsi).
 */
export async function sendTestEmailAction(
  slug: string,
  values: SmtpFormValues,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const invalid = validateSmtpForm(values);
  if (invalid) return { error: invalid };

  let password = values.password;
  if (!password) {
    const { decryptSecret } = await import("@/lib/secret-box.server");
    const existing = await getSetting<{ host?: string; user?: string; password?: string }>(createTenantDb(slug), "smtp_config", "mail");
    if (!keepsSameCredentialTarget(existing, values)) {
      return { error: "Host atau username berubah — isi password SMTP terlebih dahulu." };
    }
    password = (existing?.password && decryptSecret(existing.password)) || "";
    if (!password) return { error: "Isi password SMTP terlebih dahulu." };
  }

  const { getCurrentSession } = await import("@/lib/tenant");
  const session = await getCurrentSession();
  const targetEmail = session?.user?.email ?? (values.fromEmail || values.user);
  if (!targetEmail) return { error: "Tidak ada alamat tujuan — isi Email Pengirim dulu." };

  const { sendTenantMail } = await import("@/lib/mail");
  const result = await sendTenantMail({ ...values, password }, {
    to:      targetEmail,
    subject: "Email Test — Konfigurasi SMTP",
    html:    `<p>Ini email test dari pengaturan SMTP tenant <strong>${slug}</strong>. Kalau Anda menerima ini, konfigurasi SMTP sudah benar.</p>`,
  });

  if (!result.ok) return { error: result.error };
  return {};
}

// ── Notifikasi ────────────────────────────────────────────────────────────────
// Kanal notifikasi pelanggan (Email × WhatsApp) — docs/arsitektur-notifikasi-email.md § 3.3–3.4.
export async function saveEmailChannelSettingsAction(
  slug: string,
  values: { mode: string; toggles: Record<string, boolean> },
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const { CHANNEL_MODES, CHANNEL_MODE_KEY, EMAIL_NOTIF_KEY, EMAIL_EVENT_GROUPS } = await import("@/lib/email-notify");
  if (!(CHANNEL_MODES as readonly string[]).includes(values.mode)) return { error: "Mode kanal tidak valid." };

  // Whitelist: hanya key event yang dikenal, nilai dipaksa boolean — input lain dibuang.
  const toggles: Record<string, boolean> = {};
  for (const g of EMAIL_EVENT_GROUPS) {
    for (const it of g.items) toggles[it.key] = values.toggles?.[it.key] === true;
  }

  const tenantDb = createTenantDb(slug);
  await upsertSettings(tenantDb, "notif", { [CHANNEL_MODE_KEY]: values.mode, [EMAIL_NOTIF_KEY]: toggles });
  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}

// ── WhatsApp Gateway ──────────────────────────────────────────────────────────

export type WaConnectResult = { success: true } | { success: false; error: string };

/**
 * Daftarkan device baru di GOWA untuk tenant ini.
 * Device ID = tenant slug (unik, predictable, tidak perlu disimpan terpisah).
 * Dipanggil saat admin klik "Hubungkan WhatsApp" untuk pertama kali.
 */
export async function connectWhatsAppAction(slug: string): Promise<WaConnectResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const serviceUrl = process.env.WHATSAPP_SERVICE_URL;
  if (!serviceUrl) return { success: false, error: "WhatsApp service belum dikonfigurasi di server." };

  const { gowaBasicAuth, WA_NOTIF_DEFAULTS } = await import("@/lib/whatsapp");
  const baseUrl  = serviceUrl.replace(/\/$/, "");
  const deviceId = slug;

  // Cek apakah device_id sungguh-sungguh terdaftar & listed di GOWA (bukan cuma percaya
  // response POST /devices — pernah ditemukan kasus device dihapus di GOWA, lalu POST
  // merespons seolah "already exists" padahal device TIDAK benar-benar listed/usable).
  async function existsOnGowa(): Promise<boolean> {
    try {
      const res  = await fetch(`${baseUrl}/app/devices`, {
        headers: { Authorization: gowaBasicAuth(), "X-Device-Id": deviceId },
        cache:   "no-store",
      });
      if (!res.ok) return false;
      const data = await res.json() as { results?: { device: string }[] };
      return (data.results ?? []).some((d) => d.device === deviceId);
    } catch {
      return false;
    }
  }

  // Daftarkan device di GOWA via POST /devices.
  // GOWA return 500 (bukan 409) untuk device yang sudah ada — kedua-duanya SECARA RESPONS ok,
  // tapi TIDAK dijadikan jaminan device benar-benar usable — selalu diverifikasi ulang di bawah.
  try {
    const res = await fetch(`${baseUrl}/devices`, {
      method:  "POST",
      headers: { Authorization: gowaBasicAuth(), "Content-Type": "application/json" },
      body:    JSON.stringify({ device_id: deviceId }),
    });
    if (!res.ok) {
      const text = await res.text();
      if (!text.includes("already exists")) {
        console.error("[connectWA] GOWA create device error:", res.status, text);
        return { success: false, error: "Gagal membuat device di GOWA. Cek konfigurasi server." };
      }
      // "already exists" → lanjut ke verifikasi, JANGAN langsung dianggap sukses
    }
  } catch (err) {
    console.error("[connectWA] fetch error:", err);
    return { success: false, error: "Tidak dapat terhubung ke WhatsApp service." };
  }

  // Verifikasi device benar-benar listed. Kalau tidak, coba SEKALI lagi (POST + verifikasi
  // ulang) — cukup untuk menutup celah race/inkonsistensi GOWA yang sebelumnya bikin device
  // "hilang secara diam-diam" meski UI melaporkan sukses.
  if (!(await existsOnGowa())) {
    try {
      await fetch(`${baseUrl}/devices`, {
        method:  "POST",
        headers: { Authorization: gowaBasicAuth(), "Content-Type": "application/json" },
        body:    JSON.stringify({ device_id: deviceId }),
      });
    } catch {
      // lanjut ke verifikasi ulang di bawah — kalau fetch ini gagal, existsOnGowa() akan gagal juga
    }
    if (!(await existsOnGowa())) {
      console.error("[connectWA] Device tidak terverifikasi listed di GOWA setelah retry:", deviceId);
      return {
        success: false,
        error: "Device WhatsApp tidak berhasil dibuat di server GOWA. Coba lagi beberapa saat, atau hubungi admin platform.",
      };
    }
  }

  // Simpan config awal ke settings tenant
  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing = await getSettings(tenantClient, "notif");
  const existingConfig = existing["whatsapp_config"] as Record<string, unknown> | undefined;

  await upsert(tenantClient, "notif", {
    whatsapp_config: {
      device_id:     deviceId,
      phone_number:  existingConfig?.phone_number ?? null,
      verified:      existingConfig?.verified     ?? false,
      notifications: existingConfig?.notifications ?? WA_NOTIF_DEFAULTS,
    },
  });

  revalidatePath(`/app/${slug}/settings/notifications`);
  return { success: true };
}

/**
 * Konfirmasi koneksi setelah QR berhasil di-scan.
 * Dipanggil client saat polling status mendeteksi is_logged_in = true.
 */
export async function confirmWaConnectionAction(
  slug: string,
  phoneNumber: string | null,
): Promise<WaConnectResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing = await getSettings(tenantClient, "notif");
  const config   = existing["whatsapp_config"] as Record<string, unknown> | undefined;

  if (!config) return { success: false, error: "Config WA tidak ditemukan." };

  await upsert(tenantClient, "notif", {
    whatsapp_config: {
      ...config,
      verified:     true,
      phone_number: phoneNumber ?? config.phone_number ?? null,
    },
  });

  revalidatePath(`/app/${slug}/settings/notifications`);
  return { success: true };
}

/**
 * Putuskan koneksi WhatsApp — logout device dari GOWA + reset verified di DB.
 */
export async function disconnectWhatsAppAction(slug: string): Promise<WaConnectResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const serviceUrl = process.env.WHATSAPP_SERVICE_URL;
  if (serviceUrl) {
    const { gowaBasicAuth } = await import("@/lib/whatsapp");
    try {
      await fetch(`${serviceUrl.replace(/\/$/, "")}/app/logout`, {
        method:  "GET",
        headers: { Authorization: gowaBasicAuth(), "X-Device-Id": slug },
      });
    } catch {
      // Lanjut hapus config lokal meski GOWA gagal
    }
  }

  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing = await getSettings(tenantClient, "notif");
  const config   = existing["whatsapp_config"] as Record<string, unknown> | undefined;

  if (config) {
    await upsert(tenantClient, "notif", {
      whatsapp_config: {
        ...config,
        verified:     false,
        phone_number: null,
      },
    });
  }

  revalidatePath(`/app/${slug}/settings/notifications`);
  return { success: true };
}

/**
 * Nonaktifkan WhatsApp Gateway sepenuhnya — hapus config dari DB (kembali ke state "belum diaktifkan").
 * Berbeda dengan disconnectWhatsAppAction yang hanya reset verified/phone.
 */
export async function deactivateWhatsAppAction(slug: string): Promise<WaConnectResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const serviceUrl = process.env.WHATSAPP_SERVICE_URL;
  if (serviceUrl) {
    const { gowaBasicAuth } = await import("@/lib/whatsapp");
    try {
      await fetch(`${serviceUrl.replace(/\/$/, "")}/app/logout`, {
        method:  "GET",
        headers: { Authorization: gowaBasicAuth(), "X-Device-Id": slug },
      });
    } catch {
      // Lanjut hapus config lokal meski GOWA gagal
    }
  }

  const tenantClient = createTenantDb(slug);
  const { deleteSetting } = await import("@jalajogja/db");
  // Hapus row setting sepenuhnya (bukan set value ke null — settings.value bertipe
  // JSONB NOT NULL, upsert dengan null akan selalu gagal constraint violation).
  await deleteSetting(tenantClient, "whatsapp_config", "notif");

  revalidatePath(`/app/${slug}/settings/notifications`);
  return { success: true };
}

/**
 * Simpan pengaturan toggle notifikasi WhatsApp.
 */
export async function saveWaNotificationSettingsAction(
  slug: string,
  notifications: Record<string, boolean>,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing = await getSettings(tenantClient, "notif");
  const config   = existing["whatsapp_config"] as Record<string, unknown> | undefined;

  if (!config) return { error: "WhatsApp belum dikonfigurasi." };

  await upsert(tenantClient, "notif", {
    whatsapp_config: { ...config, notifications },
  });

  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}

/**
 * Simpan teks kustom untuk satu event notifikasi WA (override default kode).
 */
export async function saveWaTemplateAction(
  slug:  string,
  event: string,
  text:  string,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const trimmed = text.trim();
  if (!trimmed) return { error: "Teks tidak boleh kosong." };

  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing  = await getSettings(tenantClient, "notif");
  const templates = (existing["wa_message_templates"] as Record<string, string> | undefined) ?? {};

  await upsert(tenantClient, "notif", {
    wa_message_templates: { ...templates, [event]: trimmed },
  });

  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}

/**
 * Hapus override teks kustom untuk satu event — kembali pakai default kode.
 */
export async function resetWaTemplateAction(
  slug:  string,
  event: string,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);
  const { getSettings, upsertSettings: upsert } = await import("@jalajogja/db");
  const existing  = await getSettings(tenantClient, "notif");
  const templates = { ...((existing["wa_message_templates"] as Record<string, string> | undefined) ?? {}) };
  delete templates[event];

  await upsert(tenantClient, "notif", { wa_message_templates: templates });

  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}

// ─── INVITE ACTIONS ──────────────────────────────────────────────────────────

export async function createInviteAction(
  slug: string,
  data: InviteFormData
): Promise<InviteResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Hanya owner/ketua yang bisa mengundang." };
  if (!isAssignableRole(data.role)) return { success: false, error: INVALID_ROLE_MESSAGE };

  const { db: tenantDb, schema } = createTenantDb(slug);

  // Validasi memberId ada di tenant ini
  const [membership] = await db
    .select({ memberId: tenantMemberships.memberId })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, data.memberId)
      )
    )
    .limit(1);

  if (!membership) return { success: false, error: "Anggota tidak ditemukan di cabang ini." };
  if (!(await mayAttachLogin(access.tenant.id, data.memberId, access.userId)))
    return { success: false, error: LOGIN_CREATE_DENIED_MESSAGE };

  // Cek member belum jadi user aktif di tenant ini
  const [existingUser] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.memberId, data.memberId))
    .limit(1);

  if (existingUser) {
    return { success: false, error: "Anggota ini sudah memiliki akses dashboard." };
  }

  // Ambil email member dari contacts jika ada
  const [memberData] = await db
    .select({ contactId: members.contactId, name: members.name })
    .from(members)
    .where(eq(members.id, data.memberId))
    .limit(1);

  let email: string | null = null;
  if (memberData?.contactId) {
    const [contact] = await db
      .select({ email: contacts.email })
      .from(contacts)
      .where(eq(contacts.id, memberData.contactId))
      .limit(1);
    email = contact?.email ?? null;
  }

  if (data.role === "custom" && !data.customRoleId) {
    return { success: false, error: "Role kustom wajib dipilih." };
  }

  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Upsert: update token jika sudah ada invite yang belum accepted
  const [existingInvite] = await tenantDb
    .select({ id: schema.tenantInvites.id })
    .from(schema.tenantInvites)
    .where(eq(schema.tenantInvites.memberId, data.memberId))
    .limit(1);

  let inviteId: string;

  if (existingInvite) {
    await tenantDb
      .update(schema.tenantInvites)
      .set({
        role:           data.role,
        customRoleId:   data.customRoleId ?? null,
        token,
        expiresAt,
        acceptedAt:     null,
        deliveryMethod: data.deliveryMethod,
        email,
        createdBy:      access.tenantUser.id,
      })
      .where(eq(schema.tenantInvites.id, existingInvite.id));
    inviteId = existingInvite.id;
  } else {
    const [invite] = await tenantDb
      .insert(schema.tenantInvites)
      .values({
        memberId:       data.memberId,
        email,
        role:           data.role,
        customRoleId:   data.customRoleId ?? null,
        token,
        expiresAt,
        deliveryMethod: data.deliveryMethod,
        createdBy:      access.tenantUser.id,
      })
      .returning({ id: schema.tenantInvites.id });
    inviteId = invite.id;
  }

  // Kirim tautan undangan ke email anggota bila ada (best-effort; tautan tetap bisa disalin manual dari UI).
  // `email` = data tercatat di kontak anggota (bukan input request) — bukan vektor relay.
  let emailedTo: string | undefined;
  if (email) {
    try {
      const { sendMailForTenant } = await import("@/lib/mail-dispatch.server");
      const { waAppUrl, resolveOrgName } = await import("@/lib/wa-notify");
      const orgName   = await resolveOrgName(createTenantDb(slug), slug);
      const inviteUrl = await waAppUrl(slug, `/invite?token=${encodeURIComponent(token)}`);
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const sent = await sendMailForTenant(createTenantDb(slug), {
        to: email,
        subject: `Undangan mengelola ${orgName}`,
        html: `<p>Assalamu'alaikum ${esc(memberData?.name ?? "")},</p>
          <p>Anda diundang untuk ikut mengelola <strong>${esc(orgName)}</strong>.</p>
          <p><a href="${esc(inviteUrl)}">Terima undangan</a></p>
          <p>Tautan berlaku 7 hari. Abaikan email ini bila Anda tidak merasa diundang.</p>`,
      });
      if (sent.ok) emailedTo = email;
    } catch (err) {
      console.error("[createInviteAction] gagal kirim email undangan:", err);
    }
  }

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true, inviteId, token, emailedTo };
}

export async function revokeInviteAction(
  slug: string,
  inviteId: string
): Promise<StrictActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);
  await tenantDb
    .delete(schema.tenantInvites)
    .where(eq(schema.tenantInvites.id, inviteId));

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true };
}

export async function removeUserAction(
  slug: string,
  userId: string
): Promise<StrictActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  if (userId === access.tenantUser.id) {
    return { success: false, error: "Tidak bisa menghapus akses diri sendiri." };
  }

  const [targetUser] = await tenantDb
    .select({ role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  if (!targetUser) return { success: false, error: "Pengguna tidak ditemukan." };
  if (targetUser.role === "owner") return { success: false, error: "Owner tidak bisa dihapus." };

  await tenantDb
    .delete(schema.users)
    .where(eq(schema.users.id, userId));

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true };
}

export async function updateUserRoleAction(
  slug: string,
  userId: string,
  role: "ketua" | "sekretaris" | "bendahara" | "custom",
  customRoleId?: string
): Promise<StrictActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  const [target] = await tenantDb
    .select({ role: schema.users.role })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  if (!target) return { success: false, error: "Pengguna tidak ditemukan." };
  if (target.role === "owner") return { success: false, error: "Role owner tidak bisa diubah." };
  if (!isAssignableRole(role)) return { success: false, error: INVALID_ROLE_MESSAGE };

  if (role === "custom" && !customRoleId) {
    return { success: false, error: "Role kustom wajib dipilih." };
  }

  await tenantDb
    .update(schema.users)
    .set({
      role,
      customRoleId: role === "custom" ? (customRoleId ?? null) : null,
      updatedAt:    new Date(),
    })
    .where(eq(schema.users.id, userId));

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true };
}

// ─── CUSTOM ROLE ACTIONS ─────────────────────────────────────────────────────

export async function createCustomRoleAction(
  slug: string,
  data: CustomRoleFormData
): Promise<CustomRoleResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  if (!data.name.trim()) return { success: false, error: "Nama role wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);
  const [inserted] = await tenantDb
    .insert(schema.customRoles)
    .values({
      name:        data.name.trim(),
      description: data.description?.trim() || null,
      permissions: data.permissions,
    })
    .returning({ id: schema.customRoles.id });

  revalidatePath(`/app/${slug}/settings/roles`);
  return { success: true, id: inserted.id };
}

export async function updateCustomRoleAction(
  slug: string,
  roleId: string,
  data: CustomRoleFormData
): Promise<StrictActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  if (!data.name.trim()) return { success: false, error: "Nama role wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  const [existing] = await tenantDb
    .select({ isSystem: schema.customRoles.isSystem })
    .from(schema.customRoles)
    .where(eq(schema.customRoles.id, roleId))
    .limit(1);

  if (!existing) return { success: false, error: "Role tidak ditemukan." };
  if (existing.isSystem) return { success: false, error: "System role tidak bisa diedit." };

  await tenantDb
    .update(schema.customRoles)
    .set({
      name:        data.name.trim(),
      description: data.description?.trim() || null,
      permissions: data.permissions,
    })
    .where(eq(schema.customRoles.id, roleId));

  revalidatePath(`/app/${slug}/settings/roles`);
  return { success: true };
}

export async function deleteCustomRoleAction(
  slug: string,
  roleId: string
): Promise<StrictActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  const [existing] = await tenantDb
    .select({ isSystem: schema.customRoles.isSystem })
    .from(schema.customRoles)
    .where(eq(schema.customRoles.id, roleId))
    .limit(1);

  if (!existing) return { success: false, error: "Role tidak ditemukan." };
  if (existing.isSystem) return { success: false, error: "System role tidak bisa dihapus." };

  const [userWithRole] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.customRoleId, roleId))
    .limit(1);

  if (userWithRole) {
    return { success: false, error: "Role sedang digunakan — ubah role pengguna tersebut terlebih dahulu." };
  }

  await tenantDb
    .delete(schema.customRoles)
    .where(eq(schema.customRoles.id, roleId));

  revalidatePath(`/app/${slug}/settings/roles`);
  return { success: true };
}

// ─── AKTIVASI LANGSUNG ────────────────────────────────────────────────────────

export type ActivateUserData = {
  memberId:      string;
  role:          "ketua" | "sekretaris" | "bendahara" | "custom";
  customRoleId?: string;
  email:         string;
  password:      string;
  name:          string;
};

export type ActivateResult =
  | { success: true; name: string }
  | { success: false; error: string };

export type AddExistingData = {
  memberId:      string;
  role:          "ketua" | "sekretaris" | "bendahara" | "custom";
  customRoleId?: string;
};

/**
 * Beri akses dashboard ke anggota yang sudah punya akun front-end.
 * Tidak perlu password baru — pakai betterAuthUserId yang sudah ada di public.members.
 */
export async function addExistingAccountAction(
  slug: string,
  data: AddExistingData
): Promise<ActivateResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Hanya owner/ketua yang bisa menambah pengguna." };

  if (data.role === "custom" && !data.customRoleId) {
    return { success: false, error: "Role kustom wajib dipilih." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);

  // Validasi member ada di tenant ini
  const [membership] = await db
    .select({ memberId: tenantMemberships.memberId })
    .from(tenantMemberships)
    .where(and(
      eq(tenantMemberships.tenantId, access.tenant.id),
      eq(tenantMemberships.memberId, data.memberId),
    ))
    .limit(1);

  if (!membership) return { success: false, error: "Anggota tidak ditemukan di cabang ini." };

  // Ambil betterAuthUserId dan nama dari member
  const [memberData] = await db
    .select({ name: members.name, betterAuthUserId: members.betterAuthUserId })
    .from(members)
    .where(eq(members.id, data.memberId))
    .limit(1);

  if (!memberData?.betterAuthUserId) {
    return { success: false, error: "Anggota belum punya akun front-end. Gunakan metode undang atau aktifkan langsung." };
  }

  // Cek belum jadi user di tenant ini
  const [existing] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.memberId, data.memberId))
    .limit(1);

  if (existing) return { success: false, error: "Anggota ini sudah memiliki akses dashboard." };

  await tenantDb.insert(schema.users).values({
    betterAuthUserId: memberData.betterAuthUserId,
    role:             data.role,
    customRoleId:     data.role === "custom" ? (data.customRoleId ?? null) : null,
    memberId:         data.memberId,
  });

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true, name: memberData.name };
}

/**
 * Owner/ketua langsung buat akun + aktifkan pengurus tanpa kirim link.
 * Admin yang tentukan email dan password — user bisa ubah password nanti.
 */
export async function activateUserDirectAction(
  slug: string,
  data: ActivateUserData
): Promise<ActivateResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { success: false, error: "Hanya owner/ketua yang bisa mengaktifkan pengguna." };
  if (!isAssignableRole(data.role)) return { success: false, error: INVALID_ROLE_MESSAGE };

  if (!data.email.trim())       return { success: false, error: "Email wajib diisi." };
  if (data.password.length < 8) return { success: false, error: "Password minimal 8 karakter." };
  if (!data.name.trim())        return { success: false, error: "Nama wajib diisi." };
  if (data.role === "custom" && !data.customRoleId) {
    return { success: false, error: "Role kustom wajib dipilih." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);

  // Validasi member ada di tenant ini
  const [membership] = await db
    .select({ memberId: tenantMemberships.memberId })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, data.memberId)
      )
    )
    .limit(1);

  if (!membership) return { success: false, error: "Anggota tidak ditemukan di cabang ini." };
  if (!(await mayAttachLogin(access.tenant.id, data.memberId, access.userId)))
    return { success: false, error: LOGIN_CREATE_DENIED_MESSAGE };

  // Cek member belum jadi user tenant ini
  const [existingByMember] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.memberId, data.memberId))
    .limit(1);

  if (existingByMember) return { success: false, error: "Anggota ini sudah memiliki akses dashboard." };

  // Jika anggota sudah punya akun front-end, pakai langsung — jangan buat akun baru
  const [memberRecord] = await db
    .select({ betterAuthUserId: members.betterAuthUserId })
    .from(members)
    .where(eq(members.id, data.memberId))
    .limit(1);

  if (memberRecord?.betterAuthUserId) {
    await tenantDb.insert(schema.users).values({
      betterAuthUserId: memberRecord.betterAuthUserId,
      role:             data.role,
      customRoleId:     data.role === "custom" ? (data.customRoleId ?? null) : null,
      memberId:         data.memberId,
    });
    revalidatePath(`/app/${slug}/settings/users`);
    return { success: true, name: data.name.trim() };
  }

  // Cek email sudah terdaftar di Better Auth
  const { user: authUserTable } = await import("@jalajogja/db");
  const [existingAuth] = await db
    .select({ id: authUserTable.id })
    .from(authUserTable)
    .where(eq(authUserTable.email, data.email.toLowerCase().trim()))
    .limit(1);

  let userId: string;

  if (existingAuth) {
    // Email sudah ada — pakai akun yang ada (pengurus dari cabang lain dll)
    userId = existingAuth.id;

    // Pastikan akun ini belum jadi user di tenant ini
    const [existingByAuth] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, userId))
      .limit(1);

    if (existingByAuth) {
      return { success: false, error: "Email ini sudah terdaftar sebagai pengguna dashboard ini." };
    }
  } else {
    // Buat akun baru via Better Auth server API
    const { auth } = await import("@/lib/auth");
    const result = await auth.api.signUpEmail({
      body: {
        name:     data.name.trim(),
        email:    data.email.toLowerCase().trim(),
        password: data.password,
      },
    });

    if (!result?.user) return { success: false, error: "Gagal membuat akun. Coba lagi." };
    userId = result.user.id;
  }

  // Set better_auth_user_id di public.members agar pengurus bisa login front-end
  // sebagai anggota IKPM. Hanya update jika belum terisi (jaga idempotency).
  await db
    .update(members)
    .set({ betterAuthUserId: userId })
    .where(and(eq(members.id, data.memberId), isNull(members.betterAuthUserId)));

  // Buat user di tenant
  await tenantDb.insert(schema.users).values({
    betterAuthUserId: userId,
    role:             data.role,
    customRoleId:     data.role === "custom" ? (data.customRoleId ?? null) : null,
    memberId:         data.memberId,
  });

  revalidatePath(`/app/${slug}/settings/users`);
  return { success: true, name: data.name.trim() };
}

// ─── SEO PAGE OVERRIDES (Fase 3, docs/arsitektur-seo.md § 3.3) ────────────────

export type SeoOverrideFormData = {
  metaTitle?:     string;
  metaDesc?:      string;
  ogTitle?:       string;
  ogDescription?: string;
  ogImageId?:     string | null;
  robots?:        "index,follow" | "noindex" | "noindex,nofollow" | null;
};

export async function saveSeoPageOverrideAction(
  slug:    string,
  pageKey: string,
  values:  SeoOverrideFormData,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  const row = {
    metaTitle:     values.metaTitle?.trim()     || null,
    metaDesc:      values.metaDesc?.trim()      || null,
    ogTitle:       values.ogTitle?.trim()       || null,
    ogDescription: values.ogDescription?.trim() || null,
    ogImageId:     values.ogImageId || null,
    robots:        values.robots || null,
    updatedAt:     new Date(),
  };

  await tenantDb
    .insert(schema.seoPageOverrides)
    .values({ pageKey, ...row })
    .onConflictDoUpdate({ target: schema.seoPageOverrides.pageKey, set: row });

  revalidatePath(`/app/${slug}/settings/seo`);
  return {};
}

export async function resetSeoPageOverrideAction(
  slug:    string,
  pageKey: string,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);
  await tenantDb
    .delete(schema.seoPageOverrides)
    .where(eq(schema.seoPageOverrides.pageKey, pageKey));

  revalidatePath(`/app/${slug}/settings/seo`);
  return {};
}

// ── Keanggotaan (khusus tenant forum) ─────────────────────────────────────────
// Konfigurasi produk/campaign sebagai syarat iuran forum. Disimpan di settings key
// "membership_config", group "forum" (migration 0042). Dibaca oleh
// activateForumMembershipIfApplicable() di finance/billing/actions.ts saat invoice
// lunas. Lihat docs/arsitektur-backbone-ikpm.md § "Alur Pendaftaran Forum v2".

export type MembershipConfigData = {
  requiredProductId:  string | null;
  // Wajib HANYA relevan kalau slot ID-nya terisi. Admin menentukan per-item mana yang wajib —
  // TIDAK ADA lagi mode "salah satu cukup" yang membiarkan user memilih (lihat
  // docs/arsitektur-gabung-forum.md § "Redesain /gabung" untuk alasan).
  productRequired:    boolean;
  requiredCampaignId: string | null;
  campaignRequired:   boolean;
  // Teks bebas (multi-paragraf, dipisah baris baru) yang dijelaskan admin forum tentang
  // sifat/aturan keanggotaan mereka — ditampilkan apa adanya di halaman publik /gabung
  // sebelum tombol daftar. Opsional — kosong berarti tidak ada info tambahan.
  registrationInfo: string | null;
  // Nomor keanggotaan lokal forum (opsional) — null berarti fitur nonaktif, tidak ada
  // membership_number yang digenerate saat member bergabung. Lihat
  // lib/forum-membership-number.ts.
  membershipNumberFormat: ForumMembershipNumberFormat | null;
  // Opsional: pendaftar yang sudah memenuhi syarat tetap 'pending' sampai pengurus menyetujui.
  // Kunci tidak ada / false = aktif otomatis (perilaku lama). Lihat docs/arsitektur-gabung-forum.md § 9g.
  requireApproval?: boolean;
};

export async function saveMembershipConfigAction(
  slug:   string,
  values: MembershipConfigData,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (access.tenant.tenantType !== "forum") return { error: "Hanya untuk tenant forum." };

  const tenantDb = createTenantDb(slug);

  const membershipNumberFormat =
    values.membershipNumberFormat && FORUM_MEMBERSHIP_NUMBER_FORMATS.includes(values.membershipNumberFormat)
      ? values.membershipNumberFormat
      : null;

  await upsertSetting(tenantDb, "membership_config", "forum", {
    requiredProductId:  values.requiredProductId  || null,
    productRequired:    !!values.requiredProductId  && !!values.productRequired,
    requiredCampaignId: values.requiredCampaignId || null,
    campaignRequired:   !!values.requiredCampaignId && !!values.campaignRequired,
    registrationInfo:   values.registrationInfo?.trim() || null,
    membershipNumberFormat,
    requireApproval:    !!values.requireApproval,
  });

  revalidatePath(`/app/${slug}/settings/keanggotaan`);
  revalidatePath(`/${slug}/gabung`);
  return {};
}


// ── Tautan grup WhatsApp tenant (SEMUA tipe tenant: cabang, marhalah, forum) ───────────────
// Disimpan di settings key "whatsapp_group_url" group "general" — BUKAN di membership_config
// (itu forum-only). Dibuka anggota aktif lewat kartu di /akun (akun/group-actions.ts); tautan
// asli tidak pernah dikirim lewat pesan. Kosong = fitur nonaktif. Lihat
// docs/arsitektur-gabung-forum.md § 9b.
export async function saveWhatsappGroupUrlAction(slug: string, url: string): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const trimmed = url.trim();
  if (trimmed && !isValidWhatsappGroupUrl(trimmed)) {
    return { error: "Tautan harus berbentuk https://chat.whatsapp.com/xxxxxxxx (tautan undangan grup WhatsApp)." };
  }

  const tenantDb = createTenantDb(slug);
  // String kosong (bukan null): kolom settings.value jsonb NOT NULL. Kosong = fitur nonaktif.
  await upsertSetting(tenantDb, WHATSAPP_GROUP_SETTING_KEY, "general", trimmed);

  revalidatePath(`/app/${slug}/settings/keanggotaan`);
  revalidatePath(`/${slug}/akun`);
  return {};
}


// ── Penanggung Jawab (PJ) notifikasi per modul ───────────────────────────────────────────
// Siapa menerima ringkasan keuangan/keanggotaan. Hanya yang berhak mengelola pengguna (owner/admin).
// Input mentah dari klien divalidasi ulang di server (sanitizePjConfig) — id pengurus/divisi harus
// benar-benar ada di tenant ini. Lihat docs/arsitektur-notifikasi-pengurus.md § 4.1 + § 8.
export async function savePjConfigAction(slug: string, input: unknown): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  const clean = sanitizePjConfig(input, normalizePhone);

  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;

  // Id pengurus/divisi yang dikirim klien harus milik tenant ini (jangan percaya mentah).
  const [officerRows, divisionRows] = await Promise.all([
    tdb.select({ id: schema.officers.id }).from(schema.officers),
    tdb.select({ id: schema.divisions.id }).from(schema.divisions),
  ]);
  const officerIds  = new Set(officerRows.map((r) => r.id));
  const divisionIds = new Set(divisionRows.map((r) => r.id));
  for (const mod of PJ_MODULES) {
    const m = clean[mod];
    if (!m) continue;
    m.targets = m.targets.filter((t) =>
      t.type === "officer" ? officerIds.has(t.officerId)
      : t.type === "division" ? divisionIds.has(t.divisionId)
      : true,
    );
    if (m.backup) {
      const b = m.backup;
      const ok = b.type === "officer" ? officerIds.has(b.officerId)
        : b.type === "division" ? divisionIds.has(b.divisionId) : true;
      if (!ok) m.backup = null;
    }
    if (m.enabled && m.targets.length === 0) m.enabled = false; // aktif tanpa penerima tidak berarti
  }

  await upsertSetting(tenantDb, PJ_CONFIG_KEY, "notif", clean);
  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}


// Teks kerangka digest PJ yang bisa diedit per tenant. Lihat docs/arsitektur-notifikasi-pengurus.md § 8.4.
// text kosong/null = kembali ke default kode. Hanya yang boleh mengelola pengguna.
export async function savePjDigestTemplateAction(slug: string, key: string, text: string | null): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };
  if (!isPjDigestTemplateKey(key)) return { error: "Jenis pesan tidak dikenal." };

  const trimmed = (text ?? "").trim();
  if (trimmed.length > PJ_DIGEST_TEMPLATE_MAX_LENGTH) {
    return { error: `Teks terlalu panjang (maks. ${PJ_DIGEST_TEMPLATE_MAX_LENGTH} karakter).` };
  }
  if (trimmed && pjTemplateRequiresUrl(key) && !trimmed.includes("{{url}}")) {
    return { error: "Teks ini wajib memuat {{url}} — tanpa tautan, bendahara tidak bisa memverifikasi." };
  }

  const tenantDb = createTenantDb(slug);
  const current = (await getSetting<Record<string, string>>(tenantDb, PJ_DIGEST_TEMPLATE_SETTING_KEY, "notif")) ?? {};
  const next = { ...current };
  if (trimmed) next[key] = trimmed; else delete next[key];

  await upsertSetting(tenantDb, PJ_DIGEST_TEMPLATE_SETTING_KEY, "notif", next);
  revalidatePath(`/app/${slug}/settings/notifications`);
  return {};
}

// ─── INTEGRASI & PELACAKAN (docs/arsitektur-seo.md § 3) ──────────────────────

export type TrackingFormData = Partial<Record<TrackingField, string>>;

export async function saveTrackingSettingsAction(
  slug:   string,
  values: TrackingFormData,
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { error: "Akses ditolak." };
  if (!canManageUsers(access.tenantUser)) return { error: "Akses ditolak." };

  // Validasi SEMUA field dulu — jangan simpan sebagian kalau ada yang salah.
  const clean = {} as Record<TrackingField, string>;
  for (const field of Object.keys(TRACKING_SETTING_KEYS) as TrackingField[]) {
    const v = normalizeTrackingValue(field, values[field]);
    if (v === null) return { error: TRACKING_FIELD_ERRORS[field] };
    clean[field] = v;
  }

  const tenantClient = createTenantDb(access.tenant.slug);
  for (const field of Object.keys(TRACKING_SETTING_KEYS) as TrackingField[]) {
    const key = TRACKING_SETTING_KEYS[field];
    // settings.value JSONB NOT NULL → kosong = hapus row, bukan simpan null.
    if (clean[field] === "") await deleteSetting(tenantClient, key, "seo");
    else await upsertSetting(tenantClient, key, "seo", clean[field]);
  }

  revalidatePath(`/app/${slug}/settings/seo`);
  revalidatePath(`/${slug}`, "layout");
  return {};
}
