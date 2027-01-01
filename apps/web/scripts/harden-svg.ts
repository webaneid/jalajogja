// Beri Content-Disposition: attachment pada SVG lama (docs/arsitektur-medialibrary.md). Isi file tidak berubah; aman diulang.
//   Uji:    bun run scripts/harden-svg.ts
//   Ubah:   bun run scripts/harden-svg.ts --apply
import { CopyObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { db, tenants } from "@jalajogja/db";
import { s3, tenantBucket } from "../lib/minio";

const apply = process.argv.includes("--apply");
const buckets = [...(await db.select({ slug: tenants.slug }).from(tenants)).map((t) => tenantBucket(t.slug)), "platform-assets"];
let found = 0, failed = 0;

for (const bucket of buckets) {
  try {
    let token: string | undefined;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
      for (const { Key } of page.Contents ?? []) {
        if (!Key || !/\.svg$/i.test(Key)) continue;
        found++;
        console.log(`  ${bucket}/${Key}`);
        if (apply) await s3.send(new CopyObjectCommand({
          Bucket: bucket, Key,
          CopySource: `${bucket}/${Key.split("/").map(encodeURIComponent).join("/")}`,
          MetadataDirective: "REPLACE", ContentType: "image/svg+xml", ContentDisposition: "attachment",
        }));
      }
      token = page.NextContinuationToken;
    } while (token);
  } catch (e) {
    if ((e as { name?: string }).name === "NoSuchBucket") continue;
    console.error(`  GAGAL ${bucket}:`, (e as Error).message);
    failed++;
  }
}

console.log(`\n${apply ? "SELESAI" : "UJI (tidak ada yang diubah)"}: ${found} SVG, gagal ${failed}`);
process.exit(failed ? 1 : 0);
