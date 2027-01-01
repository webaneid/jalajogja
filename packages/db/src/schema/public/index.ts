export * from "./auth";
export * from "./tenants";

// ── Reference tables (seed data, Kemendagri + BPS) ────────────────────────────
export * from "./ref-ikpm-cabang";
export * from "./ref-provinces";
export * from "./ref-regencies";
export * from "./ref-districts";
export * from "./ref-villages";
export * from "./ref-professions";

// ── Helper tables (reusable FK-based) ─────────────────────────────────────────
export * from "./addresses";
export * from "./contacts";
export * from "./social-medias";

// ── Member tables ──────────────────────────────────────────────────────────────
export * from "./members";
export * from "./member-educations";
export * from "./member-businesses";
export * from "./member-owned-pesantren";
export * from "./member-professionals";
export * from "./member-media";
export * from "./member-domicile-requests";
export * from "./tenant-memberships";
export * from "./forum-membership-sequences";

// ── Akun publik (universal customer identity) ──────────────────────────────────
export * from "./profiles";

// ── OTP tokens (verifikasi phone via WhatsApp) ─────────────────────────────────
export * from "./otp-tokens";

// ── Status produsen pada akun (Portal Produsen, satu akun = satu tenant) ───────
export * from "./producer-logins";

// ── Pesantren (direktori pesantren alumni Gontor, community-driven) ────────────
export * from "./pesantren-facility-types";
export * from "./pesantren";
export * from "./member-pesantren";
export * from "./pesantren-facilities";

// ── Module + Add-on system (platform-level) ───────────────────────────────────
export * from "./modules";
export * from "./addons";
export * from "./tenant-addon-installations";
export * from "./addon-usage";

// ── Platform admin users (jalakarta internal team) ────────────────────────────
export * from "./platform-users";
export * from "./platform-settings";

// ── Import Anggota — audit trail bulk import (docs/arsitektur-import-anggota.md) ──
export * from "./import-batches";
export * from "./member-export-logs";
export * from "./report-submissions";

// ── Import/Export Post WordPress — audit trail bulk import (docs/arsitektur-import-export-post-wordpress.md) ──
export * from "./content-import";
export * from "./pj-verification";
export * from "./ro-destinations";
export * from "./address-book";

// ── Kunci edit data anggota (docs/arsitektur-anggota-upgrade.md § 9) ──
export * from "./member-edit-locks";

// ── Kode aktivasi / reset akun anggota (ADR-0006) ──
export * from "./account-activation-codes";
export * from "./member-account-unlinks";
export * from "./member-change-requests";

// ── Kamus istilah sinergi anggota ──
export * from "./ecosystem-terms";
export * from "./member-needs";
export * from "./sinergi-programs";
export * from "./tenant-applications";
export * from "./notices";
