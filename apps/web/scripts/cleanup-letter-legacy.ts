// Sekali jalan setelah deploy audit Surat: (1) hapus PDF surat di bucket PUBLIK, (2) enkripsi NIK polos di surat massal.
// Tanpa --apply hanya melaporkan. --backup=DIR menyalin PDF-nya dulu (gagal menyalin = tidak ada yang dihapus).
// bun run --preload ./scripts/stub-server-only.ts scripts/cleanup-letter-legacy.ts [--backup=DIR] [--apply]
import { mkdir, writeFile } from "fs/promises";
import { dirname, join } from "path";
import { GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { eq, like, sql } from "drizzle-orm";
import { db, tenants, createTenantDb, encryptPii } from "@jalajogja/db";
import { s3, tenantBucket, publicUrl, deleteFile, LEGACY_LETTER_PDF } from "@/lib/minio";

// Opsi asing (mis. versi skrip lama di server) WAJIB menghentikan proses sebelum ada yang dihapus
const unknown = process.argv.slice(2).filter((a) => a !== "--apply" && !/^--backup=.+/.test(a));
if (unknown.length) {
  console.error(`Opsi tidak dikenal: ${unknown.join(" ")}. Tidak ada yang diubah.`);
  process.exit(1);
}
const apply = process.argv.includes("--apply");
const backup = process.argv.find((a) => a.startsWith("--backup="))?.slice("--backup=".length);
let failed = 0;
for (const { slug } of await db.select({ slug: tenants.slug }).from(tenants)) {
  try {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket: tenantBucket(slug), Prefix: "letters/", ContinuationToken: token }))
        .catch((e) => { if (e.name === "NoSuchBucket") return null; throw e; });
      for (const o of page?.Contents ?? []) if (o.Key && LEGACY_LETTER_PDF.test(o.Key)) keys.push(o.Key);
      token = page?.NextContinuationToken;
    } while (token);

    const { db: t, schema } = createTenantDb(slug);
    const links = await t.select({ id: schema.letters.id }).from(schema.letters).where(like(schema.letters.pdfUrl, `${publicUrl(slug, "")}%`));
    const plain = await t.select({ id: schema.letters.id, mf: schema.letters.mergeFields }).from(schema.letters)
      .where(sql`${schema.letters.mergeFields} ->> 'recipient.nik' ~ '^[0-9]+$'`);

    if (backup) {
      for (const k of keys) {
        const file = await s3.send(new GetObjectCommand({ Bucket: tenantBucket(slug), Key: k }));
        const path = join(backup, slug, k);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, await file.Body!.transformToByteArray());
      }
      if (keys.length) console.log(`${slug}: ${keys.length} PDF disalin ke ${join(backup, slug)}`);
    }

    if (apply) {
      for (const k of keys) await deleteFile(slug, k);
      for (const l of links) await t.update(schema.letters).set({ pdfUrl: null, pdfGeneratedAt: null }).where(eq(schema.letters.id, l.id));
      // NIK terenkripsi mengubah sidik isi: tidak masalah, surat salinan yang sudah TTD tetap sah
      for (const l of plain) {
        const mf = l.mf as Record<string, string>;
        await t.update(schema.letters).set({ mergeFields: { ...mf, "recipient.nik": encryptPii(mf["recipient.nik"]) ?? "" } }).where(eq(schema.letters.id, l.id));
      }
    }
    console.log(`${slug}: ${keys.length} PDF publik, ${links.length} tautan lama, ${plain.length} NIK polos${apply ? " — dibereskan" : ""}`);
  } catch (e) {
    failed++;
    console.error(`${slug}: GAGAL`, e instanceof Error ? e.message : e);
  }
}
if (!apply) console.log("Belum ada yang diubah. Tambahkan --apply untuk menjalankan.");
process.exit(failed ? 1 : 0);
