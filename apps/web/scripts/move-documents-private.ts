// Pindahkan file Dokumen lama dari bucket publik ke bucket privat (docs/arsitektur-document.md). Aman diulang.
//   Uji (tidak mengubah apa pun):  bun run --env-file=.env.local scripts/move-documents-private.ts
//   1) Salin ke privat:            ... scripts/move-documents-private.ts --apply
//   2) Hapus salinan publik:       ... scripts/move-documents-private.ts --apply --delete
// Jalankan SESUDAH kode baru aktif; sesudah --delete, mengembalikan kode lama tidak aman. Cadangkan DB + MinIO dulu.
// File publik hanya dihapus bila tidak dirujuk di tempat lain; yang dipertahankan dilaporkan.
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { sql } from "drizzle-orm";
import { db, tenants } from "@jalajogja/db";
import { s3, tenantBucket, privateBucket, ensurePrivateBucket, uploadPrivate, deleteFile } from "../lib/minio";
import { newDocumentKey } from "../lib/document-storage.server";
import { DOCUMENT_MIMES, isDocumentMime } from "../lib/document-file";

const apply = process.argv.includes("--apply");
const remove = process.argv.includes("--delete");
const q = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)) as unknown as T[];
const ident = (s: string) => sql.identifier(s);

type Media = { id: string; path: string; variants: Record<string, string> | null; mime_type: string; size: number };

/**
 * Cari media di SEMUA tabel semua tenant + public (baris dibaca sebagai teks, jadi kolom uuid/jsonb/array ikut).
 * Yang dicari id dan nama dasar file — mencakup varian ukuran dan URL ter-encode.
 */
async function usedIn(schema: string, media: Media): Promise<string | null> {
  const stem = media.path.split("/").pop()!.replace(/\.[^.]+$/, "");
  const tables = await q<{ table_schema: string; table_name: string }>(sql`
    select table_schema, table_name from information_schema.tables
    where table_type = 'BASE TABLE' and (table_schema = 'public' or table_schema like 'tenant\\_%')
      and not (table_schema = ${schema} and table_name in ('media', 'document_versions'))`);
  for (const t of tables) {
    const [hit] = await q(sql`select 1 from ${ident(t.table_schema)}.${ident(t.table_name)} r
      where strpos(r::text, ${media.id}) > 0 or strpos(r::text, ${stem}) > 0 limit 1`);
    if (hit) return `${t.table_schema}.${t.table_name}`;
  }
  return null;
}

let moved = 0, removed = 0, kept = 0, failed = 0;

for (const { slug } of await db.select({ slug: tenants.slug }).from(tenants)) {
  const schema = `tenant_${slug}`;
  const [has] = await q(sql`select 1 from information_schema.tables where table_schema = ${schema} and table_name = 'document_versions'`);
  if (!has) continue;
  const versions = ident(schema);

  const files = await q<Media & { pending: number }>(sql`
    select m.id, m.path, m.variants, m.mime_type, m.size, count(*) filter (where v.private_key is null)::int as pending
    from ${versions}.document_versions v join ${versions}.media m on m.id = v.file_id
    group by m.id, m.path, m.variants, m.mime_type, m.size`);

  // File dokumen di Media Library yang tidak dipakai versi mana pun — tetap publik, ditinjau manual
  const loose = await q<Media>(sql`
    select m.id, m.path, m.variants, m.mime_type, m.size from ${versions}.media m
    where m.mime_type in (${sql.join(DOCUMENT_MIMES.map((x) => sql`${x}`), sql`, `)})
      and not exists (select 1 from ${versions}.document_versions v where v.file_id = m.id)`);
  for (const m of loose) if (!(await usedIn(schema, m))) console.log(`  TINJAU  ${slug}: ${m.path} — tidak dipakai di mana pun, masih publik`);

  if (!files.length) continue;
  console.log(`\n== ${slug}: ${files.length} file`);
  if (apply) await ensurePrivateBucket(slug);

  for (const f of files) {
    try {
      // Bukan PDF/DOC/DOCX (data lama): jangan dipindah atau dihapus
      if (!isDocumentMime(f.mime_type)) {
        console.log(`  LEWATI  ${f.path} — jenisnya ${f.mime_type}; file publiknya TETAP terbuka`);
        kept++;
        continue;
      }
      if (f.pending > 0) {
        console.log(`  salin   ${f.path} (${f.pending} versi)`);
        if (apply) {
          const src = await s3.send(new GetObjectCommand({ Bucket: tenantBucket(slug), Key: f.path }));
          const body = Buffer.from(await src.Body!.transformToByteArray());
          const key = newDocumentKey(f.mime_type);
          await uploadPrivate(slug, key, body, f.mime_type);
          const head = await s3.send(new HeadObjectCommand({ Bucket: privateBucket(slug), Key: key }));
          if (head.ContentLength !== body.length) throw new Error("ukuran salinan tidak sama");
          await db.execute(sql`update ${versions}.document_versions set private_key = ${key}, mime_type = ${f.mime_type}, file_size = ${f.size} where file_id = ${f.id} and private_key is null`);
        }
        moved++;
      }
      const where = await usedIn(schema, f);
      if (where) {
        console.log(`  SIMPAN  ${f.path} — masih dipakai di ${where}; file publiknya TETAP terbuka`);
        kept++;
        continue;
      }
      console.log(`  hapus   ${f.path}`);
      if (apply && remove) {
        for (const p of new Set([f.path, ...Object.values(f.variants ?? {})])) if (p) await deleteFile(slug, p);
        await db.execute(sql`delete from ${versions}.media where id = ${f.id}`);
      }
      removed++;
    } catch (e) {
      console.error(`  GAGAL   ${f.path}:`, (e as Error).message);
      failed++;
    }
  }
}

console.log(`\n${apply ? "SELESAI" : "UJI (tidak ada yang diubah)"}: disalin ${moved}, ${apply && remove ? "dihapus" : "siap dihapus (--delete)"} ${removed}, dipertahankan ${kept}, gagal ${failed}`);
process.exit(failed ? 1 : 0);
