import "server-only";
import { eq } from "drizzle-orm";
import { db, platformSettings } from "@jalajogja/db";
import { readTrackingConfig, type TrackingConfig } from "./tracking-ids";

/** ID pelacakan situs Jalakarta sendiri (bukan tenant). Divalidasi ulang saat dibaca. */
export async function getPlatformTracking(): Promise<TrackingConfig> {
  const [row] = await db.select({ tracking: platformSettings.tracking }).from(platformSettings)
    .where(eq(platformSettings.id, "default")).limit(1);
  return readTrackingConfig(row?.tracking ?? {});
}
