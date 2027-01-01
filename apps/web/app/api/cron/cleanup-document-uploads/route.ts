export const dynamic = "force-dynamic";
// Hapus file Dokumen di bucket privat yang tidak dirujuk versi mana pun (unggahan batal disimpan). Harian.
// Hanya awalan `documents/` — bucket yang sama dipakai berkas pengajuan produsen.
import { NextRequest, NextResponse } from "next/server";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { db, tenants, createTenantDb } from "@jalajogja/db";
import { eq, isNotNull } from "drizzle-orm";
import { s3, privateBucket, deletePrivate } from "@/lib/minio";

const MIN_AGE_MS = 48 * 60 * 60 * 1000; // token unggah berlaku 24 jam

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const active = await db.select({ slug: tenants.slug }).from(tenants).where(eq(tenants.isActive, true));
  let deleted = 0;
  const failed: string[] = [];

  for (const { slug } of active) {
    try {
      const objects: { key: string; at: number }[] = [];
      let token: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: privateBucket(slug), Prefix: "documents/", ContinuationToken: token }));
        for (const o of page.Contents ?? []) if (o.Key && o.LastModified) objects.push({ key: o.Key, at: o.LastModified.getTime() });
        token = page.NextContinuationToken;
      } while (token);
      if (!objects.length) continue;

      const { db: tdb, schema } = createTenantDb(slug);
      const used = new Set((await tdb.select({ key: schema.documentVersions.privateKey }).from(schema.documentVersions)
        .where(isNotNull(schema.documentVersions.privateKey))).map((r) => r.key));
      const stale = objects.filter((o) => !used.has(o.key) && Date.now() - o.at >= MIN_AGE_MS);
      // Pengaman: sebagian besar file "tak dirujuk" biasanya berarti DB salah (habis dipulihkan dari cadangan lama)
      if (stale.length > 20 && stale.length > objects.length / 2) {
        console.error(`cleanup-document-uploads ${slug}: ${stale.length}/${objects.length} tak dirujuk — dilewati, periksa dulu`);
        failed.push(slug);
        continue;
      }
      for (const o of stale) {
        await deletePrivate(slug, o.key);
        deleted++;
      }
    } catch (e) {
      if ((e as { name?: string }).name === "NoSuchBucket") continue;
      console.error(`cleanup-document-uploads ${slug}:`, e);
      failed.push(slug);
    }
  }

  return NextResponse.json({ deleted, failed }, { status: failed.length ? 500 : 200 });
}
