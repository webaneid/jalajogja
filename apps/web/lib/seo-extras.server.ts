import "server-only";
import { createTenantDb } from "@jalajogja/db";
import { eq } from "drizzle-orm";
import { resolveMediaUrl } from "./minio";
import { isSafeExternalUrl } from "./safe-url";
import type { GenerateMetadataParams } from "./seo";

type Extras = Partial<Pick<GenerateMetadataParams, "canonicalUrl" | "robots" | "twitterCard" | "ogImageUrl">>;

/**
 * Isian lanjutan SeoPanel (canonical, robots, gambar share, jenis kartu) sebuah konten.
 * Hanya kunci yang benar-benar diisi yang dikembalikan, supaya aman di-spread menimpa default.
 */
export async function getSeoExtras(
  tenantSlug: string,
  kind: "posts" | "pages" | "products" | "events" | "campaigns",
  contentSlug: string,
): Promise<Extras> {
  const { db, schema } = createTenantDb(tenantSlug);
  const table = schema[kind];
  const [row] = await db
    .select({ canonicalUrl: table.canonicalUrl, robots: table.robots, ogImageId: table.ogImageId, twitterCard: table.twitterCard })
    .from(table)
    .where(eq(table.slug, contentSlug))
    .limit(1);
  if (!row) return {};

  const extras: Extras = {};
  if (row.canonicalUrl && isSafeExternalUrl(row.canonicalUrl)) extras.canonicalUrl = row.canonicalUrl;
  if (row.robots) extras.robots = row.robots;
  if (row.twitterCard) extras.twitterCard = row.twitterCard;
  if (row.ogImageId) {
    const [media] = await db
      .select({ path: schema.media.path, variants: schema.media.variants })
      .from(schema.media).where(eq(schema.media.id, row.ogImageId)).limit(1);
    if (media) extras.ogImageUrl = resolveMediaUrl(tenantSlug, media.path, media.variants as Record<string, string> | null);
  }
  return extras;
}
