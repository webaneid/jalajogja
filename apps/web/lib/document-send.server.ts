import "server-only";
// Dokumen dari IKPM Pusat ke tenant (docs/rencana-dokumen-kirim-pusat.md).
// Penanda documents.structured_data.fromPusat HANYA ditulis di sini. PEMANGGIL wajib sudah memeriksa getTenantAccess.
import { and, eq, like, max, ne, sql } from "drizzle-orm";
import { createTenantDb, db, getSetting, tenants, upsertSetting } from "@jalajogja/db";
import { canAddressOrgs } from "@/lib/announcement-rules";
import { newDocumentKey } from "@/lib/document-storage.server";
import { isValidUuid } from "@/lib/is-uuid";
import { deletePrivate, ensurePrivateBucket, getPrivate, uploadPrivate } from "@/lib/minio";
import { DOC_SOURCE, encodeOrgSource } from "@/lib/org-audience";
import { canEdit } from "@/lib/permissions";
import type { TenantAccessResult } from "@/lib/tenant";
import type { OrgPick } from "@/components/ui/org-multi-picker";

export type FromPusat = { id: string; versionId: string; locked: boolean };
export const fromPusat = (v: unknown) => (v as { fromPusat?: FromPusat } | null)?.fromPusat ?? null;

export const canSendDocuments = (access: TenantAccessResult) =>
  access.tenant.tenantType === "pusat" && canEdit(access.tenantUser, "dokumen") && canAddressOrgs(access.tenantUser);

const activeTenants = () => db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name }).from(tenants)
  .where(and(eq(tenants.isActive, true), ne(tenants.tenantType, "pusat"))).orderBy(tenants.name);

export const listDocumentOrgs = async () => (await activeTenants()).map((o) => ({ value: o.id, label: o.name }));

const cleanPick = (p: OrgPick | null | undefined): OrgPick =>
  ({ all: p?.all === true, ids: (Array.isArray(p?.ids) ? p.ids : []).filter(isValidUuid).slice(0, 500) });

// ─── Tujuan bawaan per kategori ──────────────────────────────────────────────

export const getCategoryTargets = async (slug: string) =>
  (await getSetting<Record<string, OrgPick>>(createTenantDb(slug), "document_targets", "general")) ?? {};

export async function saveCategoryTarget(slug: string, categoryId: string, pick: OrgPick) {
  if (!isValidUuid(categoryId)) return;
  const all = { ...(await getCategoryTargets(slug)) };
  const clean = cleanPick(pick);
  if (clean.all || clean.ids.length) all[categoryId] = clean; else delete all[categoryId];
  await upsertSetting(createTenantDb(slug), "document_targets", "general", all);
}

// ─── Penerima ────────────────────────────────────────────────────────────────

const copyOf = (docId: string) => sql`structured_data->'fromPusat'->>'id' = ${docId}`;

export async function listDocumentRecipients(docId: string, currentVersionId: string | null) {
  const rows = await Promise.all((await activeTenants()).map(async (o) => {
    const { db: tdb, schema } = createTenantDb(o.slug);
    const [d] = await tdb.select({ visibility: schema.documents.visibility, data: schema.documents.structuredData })
      .from(schema.documents).where(copyOf(docId)).limit(1);
    const from = fromPusat(d?.data);
    return d && from ? { name: o.name, public: d.visibility === "public", outdated: from.versionId !== currentVersionId } : null;
  }));
  return rows.filter((r) => r !== null);
}

async function inbox(slug: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const c = schema.documentCategories;
  await tdb.insert(c).values({ name: "Dari IKPM Pusat", slug: "dari-ikpm-pusat" }).onConflictDoNothing();
  const [row] = await tdb.select({ id: c.id }).from(c).where(like(c.slug, "dari-ikpm-pusat")).limit(1);
  return row!.id;
}

type Result = { success: true; message: string } | { success: false; error: string };

export async function sendDocument(access: TenantAccessResult, docId: string, pick: OrgPick, locked: boolean): Promise<Result> {
  if (!isValidUuid(docId)) return { success: false, error: "Dokumen tidak ditemukan." };
  const want = cleanPick(pick);
  const targets = (await activeTenants()).filter((o) => want.all || want.ids.includes(o.id));
  if (!targets.length) return { success: false, error: "Pilih minimal satu tenant." };

  const slug = access.tenant.slug;
  const source = createTenantDb(slug);
  const sent: string[] = [], failed: string[] = [];

  // Baris dokumen Pusat dikunci: klik ganda tidak menghasilkan dua salinan
  const outcome = await source.db.transaction(async (tx): Promise<Result | null> => {
    const [doc] = await tx.select().from(source.schema.documents).where(eq(source.schema.documents.id, docId)).for("update");
    const [version] = doc?.currentVersionId
      ? await tx.select().from(source.schema.documentVersions).where(eq(source.schema.documentVersions.id, doc.currentVersionId)).limit(1)
      : [];
    if (!doc || !version) return { success: false, error: "Dokumen tidak ditemukan." };
    if (!version.privateKey) return { success: false, error: "Unggah versi baru dokumen ini dulu, lalu kirim." };
    const body = await getPrivate(slug, version.privateKey);
    const mime = version.mimeType ?? "application/pdf";

    for (const org of targets) {
      let key = "";
      try {
        const dest = createTenantDb(org.slug);
        const d = dest.schema.documents, v = dest.schema.documentVersions;
        const [there] = await dest.db.select({ id: d.id, data: d.structuredData }).from(d).where(copyOf(docId)).limit(1);
        const marker = { fromPusat: { id: docId, versionId: version.id, locked } satisfies FromPusat };
        const lock = locked ? { visibility: "internal" as const } : {};

        if (there && fromPusat(there.data)?.versionId === version.id) {
          await dest.db.update(d).set({ structuredData: marker, ...lock }).where(eq(d.id, there.id));
          continue;
        }
        await ensurePrivateBucket(org.slug);
        key = newDocumentKey(mime);
        await uploadPrivate(org.slug, key, body, mime);
        const categoryId = there ? null : await inbox(org.slug);
        await dest.db.transaction(async (t) => {
          const id = there?.id ?? (await t.insert(d).values({
            title: doc.title, description: doc.description, categoryId, visibility: "internal",
          }).returning({ id: d.id }))[0]!.id;
          const [{ top }] = await t.select({ top: max(v.versionNumber) }).from(v).where(eq(v.documentId, id)) as [{ top: number | null }];
          const [added] = await t.insert(v).values({
            documentId: id, versionNumber: (top ?? 0) + 1, privateKey: key, fileName: version.fileName,
            fileSize: version.fileSize, mimeType: mime, notes: "Dari IKPM Pusat",
          }).returning({ id: v.id });
          await t.update(d).set({
            title: doc.title, description: doc.description, currentVersionId: added!.id, structuredData: marker,
            updatedAt: new Date(), ...lock,
          }).where(eq(d.id, id));
        });
        sent.push(org.id);
      } catch (e) {
        console.error("[sendDocument]", org.slug, e);
        if (key) await deletePrivate(org.slug, key).catch(() => {});
        failed.push(org.name);
      }
    }

    // Lonceng: hanya yang barusan menerima yang mendapat kabar baru
    if (sent.length) {
      const a = source.schema.announcements;
      const [old] = await tx.select({ source: a.source }).from(a)
        .where(and(like(a.source, `${DOC_SOURCE}%`), eq(a.sourceId, docId))).limit(1);
      await tx.delete(a).where(and(like(a.source, `${DOC_SOURCE}%`), eq(a.sourceId, docId)));
      const before = old?.source?.split(":")[2]?.split(",") ?? [];
      const source_ = encodeOrgSource(DOC_SOURCE, { target: "tenants", tenantIds: [...new Set([...before, ...sent])] });
      await tx.insert(a).values({
        slug: `auto_dokumen_${docId}`, title: `Dokumen dari ${access.tenant.name}: ${doc.title}`.slice(0, 200),
        excerpt: "Tersimpan di Dokumen, kategori Dari IKPM Pusat.", linkUrl: "/dokumen/semua",
        status: "published", audience: "members", publishedAt: new Date(), source: source_, sourceId: docId,
      });
    }
    return null;
  });
  if (outcome) return outcome;
  const done = sent.length ? `Terkirim ke ${sent.length} tenant.` : "Semua tujuan sudah punya versi terbaru.";
  return { success: true, message: failed.length ? `${done} Gagal: ${failed.join(", ")}.` : done };
}
