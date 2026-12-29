import "server-only";

// Divisi penanggung jawab (PJ): pengurus teratasnya menerima ringkasan & tautan verifikasi pembayaran, jadi susunannya
// hanya boleh diubah pengelola. Nama ikut dicocokkan karena aktivasi periode memindahkan target PJ berdasarkan nama.
import { eq } from "drizzle-orm";
import { getSetting, type createTenantDb } from "@jalajogja/db";
import { PJ_CONFIG_KEY, PJ_MODULES, type OfficerNotificationConfig } from "@/lib/pj-config";

export async function pjDivisionGuard(tenantDb: ReturnType<typeof createTenantDb>) {
  const config = await getSetting<OfficerNotificationConfig>(tenantDb, PJ_CONFIG_KEY, "notif");
  const ids = new Set(PJ_MODULES.flatMap((m) => [...(config?.[m]?.targets ?? []), config?.[m]?.backup])
    .flatMap((t) => (t?.type === "division" ? [t.divisionId] : [])));
  if (!ids.size) return { byId: (_id: string | null) => false, byName: (_name: string) => false };

  const { db: tdb, schema } = tenantDb;
  const divisions = await tdb.select({ id: schema.divisions.id, name: schema.divisions.name }).from(schema.divisions);
  const key = (name: string) => name.trim().toLowerCase();
  const names = new Set(divisions.filter((d) => ids.has(d.id)).map((d) => key(d.name)));
  const byName = (name: string) => names.has(key(name));
  const byId = (id: string | null) => !!id && (ids.has(id) || divisions.some((d) => d.id === id && byName(d.name)));
  return { byId, byName };
}
