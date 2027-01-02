// Pengumuman ANTAR-ORGANISASI (docs/rencana-notifikasi-dashboard.md): disimpan di tabel pengumuman milik IKPM
// Pusat, dibedakan lewat kolom `source` (selalu berawalan "org"), hanya tampil di dashboard, tidak di website.

export const ORG_TYPES = { cabang: "Cabang", forum: "Forum", marhalah: "Marhalah", pusat: "IKPM Pusat" } as const;
export type OrgType = keyof typeof ORG_TYPES;
export type OrgTarget = { target: "all" | "tenants" | OrgType; tenantIds: string[] };

export const ORG_SOURCE = "org:";                   // dibuat pengurus Pusat
export const PLATFORM_SOURCE = "org-platform:";     // dibuat platform
export const EVENT_SOURCE = "org-event:";          // kabar event dari organisasi mana pun; sourceId "{tenantId}:{eventId}"
export const DOC_SOURCE = "org-dokumen:";        // dokumen terkirim dari Pusat; sourceId = id dokumen Pusat
export const REPORT_SOURCE = "org-laporan";         // otomatis: laporan tahunan terkirim

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** null = sasaran tidak sah. */
export function encodeOrgSource(prefix: string, t: OrgTarget | null | undefined): string | null {
  if (t?.target === "all") return `${prefix}all`;
  if (t?.target === "tenants") {
    const ids = (Array.isArray(t.tenantIds) ? t.tenantIds : []).filter((id) => UUID.test(id)).slice(0, 500);
    return ids.length ? `${prefix}tenants:${ids.join(",")}` : null;
  }
  return t && Object.hasOwn(ORG_TYPES, t.target) ? `${prefix}types:${t.target}` : null;
}

export function parseOrgSource(source: string | null | undefined): OrgTarget | null {
  if (!source?.startsWith("org")) return null;
  const [, kind, value = ""] = source.split(":");
  if (kind === "all") return { target: "all", tenantIds: [] };
  if (kind === "tenants") return { target: "tenants", tenantIds: value.split(",") };
  return kind === "types" && Object.hasOwn(ORG_TYPES, value) ? { target: value as OrgType, tenantIds: [] } : null;
}

export function targetsOrg(source: string, tenant: { id: string; tenantType: string }) {
  const t = parseOrgSource(source);
  if (!t) return false;
  return t.target === "all" || (t.target === "tenants" ? t.tenantIds.includes(tenant.id) : t.target === tenant.tenantType);
}

export function orgTargetLabel(source: string) {
  const t = parseOrgSource(source);
  if (!t) return "";
  if (t.target === "all") return "Semua organisasi";
  return t.target === "tenants" ? `${t.tenantIds.length} organisasi pilihan` : `Semua ${ORG_TYPES[t.target]}`;
}
