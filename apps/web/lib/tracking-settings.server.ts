import "server-only";
import { eq, sql } from "drizzle-orm";
import type { TenantDb } from "@jalajogja/db";
import { readTrackingConfig, type TrackingConfig } from "./tracking-ids";

/**
 * ID pelacakan dibaca sebagai TEKS asli. Lewat getSettings, string yang isinya angka semua (ID Meta Pixel)
 * di-parse dua kali menjadi number — dibuang validasi, dan 16 digit berubah nilainya.
 */
export async function getTrackingConfig({ db, schema }: TenantDb): Promise<TrackingConfig> {
  const rows = await db
    .select({ key: schema.settings.key, value: sql<string>`${schema.settings.value} #>> '{}'` })
    .from(schema.settings)
    .where(eq(schema.settings.group, "seo"));
  return readTrackingConfig(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}
