"use server";

import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, canDelete } from "@/lib/permissions";
import { eq, and, count, max, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { isValidUuid } from "@/lib/is-uuid";
import { readUpload } from "@/lib/document-storage.server";
import { deletePrivate } from "@/lib/minio";
import { fromPusat } from "@/lib/document-send.server";

// ─── Types ────────────────────────────────────────────────────────────────────

export type DocumentData = {
  title:        string;
  description?: string | null;
  categoryId?:  string | null;
  visibility:   "internal" | "public";
  tags?:        string[];
  // Token dari /api/documents/upload — wajib saat create
  uploadToken?:  string;
  versionNotes?: string | null;
  // SEO (Fase 1, docs/arsitektur-seo.md § 3.1)
  metaTitle?:     string | null;
  metaDesc?:      string | null;
  ogTitle?:       string | null;
  ogDescription?: string | null;
  ogImageId?:     string | null;
  twitterCard?:   "summary" | "summary_large_image" | null;
  focusKeyword?:  string | null;
  canonicalUrl?:  string | null;
  robots?:        "index,follow" | "noindex" | "noindex,nofollow";
  schemaType?:    string;
};

const BAD_FILE = "Unggahan file tidak sah atau kedaluwarsa. Unggah ulang.";
const toVisibility = (v: unknown) => (v === "public" ? "public" as const : "internal" as const);

// ─── createDocumentAction ─────────────────────────────────────────────────────
// Buat dokumen baru sekaligus versi pertama.

export async function createDocumentAction(
  slug: string,
  data: DocumentData,
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };

  if (!data.title?.trim()) return { success: false as const, error: "Judul wajib diisi." };
  if (!data.uploadToken) return { success: false as const, error: "File wajib diunggah." };
  const file = readUpload(data.uploadToken, slug, access.userId);
  if (!file) return { success: false as const, error: BAD_FILE };

  const { db, schema } = createTenantDb(slug);

  try {
    // INSERT dokumen
    const [doc] = await db
      .insert(schema.documents)
      .values({
        title:       data.title.trim(),
        description: data.description?.trim() || null,
        categoryId:  data.categoryId || null,
        visibility:  toVisibility(data.visibility),
        tags:        data.tags ?? [],
        createdBy:   access.tenantUser.id,
        metaTitle:      data.metaTitle      || null,
        metaDesc:       data.metaDesc       || null,
        ogTitle:        data.ogTitle        || null,
        ogDescription:  data.ogDescription  || null,
        ogImageId:      data.ogImageId      || null,
        twitterCard:    data.twitterCard    ?? "summary_large_image",
        focusKeyword:   data.focusKeyword   || null,
        canonicalUrl:   data.canonicalUrl   || null,
        robots:         data.robots         ?? "index,follow",
        schemaType:     data.schemaType     || "WebPage",
      })
      .returning({ id: schema.documents.id });

    // INSERT versi 1
    const [version] = await db
      .insert(schema.documentVersions)
      .values({
        documentId:    doc.id,
        versionNumber: 1,
        privateKey:    file.key,
        fileName:      file.name,
        fileSize:      file.size,
        mimeType:      file.mime,
        notes:         data.versionNotes?.trim() || null,
        uploadedBy:    access.tenantUser.id,
      })
      .returning({ id: schema.documentVersions.id });

    // UPDATE current_version_id
    await db
      .update(schema.documents)
      .set({ currentVersionId: version.id, updatedAt: new Date() })
      .where(eq(schema.documents.id, doc.id));

    revalidatePath(`/app/${slug}/dokumen/semua`);
    return { success: true as const, data: { documentId: doc.id } };
  } catch (e) {
    console.error("createDocumentAction:", e);
    return { success: false as const, error: "Gagal menyimpan dokumen." };
  }
}

// ─── updateDocumentAction ─────────────────────────────────────────────────────
// Update metadata saja — versi tidak berubah.

export async function updateDocumentAction(
  slug:  string,
  docId: string,
  data:  Omit<DocumentData, "uploadToken" | "versionNotes">,
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };
  if (!data.title?.trim()) return { success: false as const, error: "Judul wajib diisi." };

  const { db, schema } = createTenantDb(slug);

  // Dikunci pengirimnya (IKPM Pusat): tetap internal
  const [current] = isValidUuid(docId)
    ? await db.select({ data: schema.documents.structuredData }).from(schema.documents).where(eq(schema.documents.id, docId)).limit(1)
    : [];
  const locked = fromPusat(current?.data)?.locked === true;

  try {
    await db
      .update(schema.documents)
      .set({
        title:       data.title.trim(),
        description: data.description?.trim() || null,
        categoryId:  data.categoryId || null,
        visibility:  locked ? "internal" : toVisibility(data.visibility),
        tags:        data.tags ?? [],
        updatedAt:   new Date(),
        metaTitle:      data.metaTitle      || null,
        metaDesc:       data.metaDesc       || null,
        ogTitle:        data.ogTitle        || null,
        ogDescription:  data.ogDescription  || null,
        ogImageId:      data.ogImageId      || null,
        twitterCard:    data.twitterCard    ?? "summary_large_image",
        focusKeyword:   data.focusKeyword   || null,
        canonicalUrl:   data.canonicalUrl   || null,
        robots:         data.robots         ?? "index,follow",
        schemaType:     data.schemaType     || "WebPage",
      })
      .where(eq(schema.documents.id, docId));

    revalidatePath(`/app/${slug}/dokumen/semua`);
    revalidatePath(`/app/${slug}/dokumen/${docId}`);
    return { success: true as const };
  } catch (e) {
    console.error("updateDocumentAction:", e);
    return { success: false as const, error: "Gagal memperbarui dokumen." };
  }
}

// ─── uploadNewVersionAction ───────────────────────────────────────────────────
// Upload versi baru — insert document_versions + update current_version_id.

export async function uploadNewVersionAction(
  slug:     string,
  docId:    string,
  fileData: { uploadToken: string; notes?: string | null },
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };

  const file = readUpload(fileData.uploadToken, slug, access.userId);
  if (!file) return { success: false as const, error: BAD_FILE };
  if (!isValidUuid(docId)) return { success: false as const, error: "Dokumen tidak ditemukan." };

  const { db, schema } = createTenantDb(slug);

  try {
    // Cari version_number tertinggi untuk dokumen ini
    const [{ maxVer }] = await db
      .select({ maxVer: max(schema.documentVersions.versionNumber) })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, docId));

    const nextVersion = (maxVer ?? 0) + 1;

    const [version] = await db
      .insert(schema.documentVersions)
      .values({
        documentId:    docId,
        versionNumber: nextVersion,
        privateKey:    file.key,
        fileName:      file.name,
        fileSize:      file.size,
        mimeType:      file.mime,
        notes:         fileData.notes?.trim() || null,
        uploadedBy:    access.tenantUser.id,
      })
      .returning({ id: schema.documentVersions.id });

    await db
      .update(schema.documents)
      .set({ currentVersionId: version.id, updatedAt: new Date() })
      .where(eq(schema.documents.id, docId));

    revalidatePath(`/app/${slug}/dokumen/${docId}`);
    return { success: true as const, data: { versionId: version.id, versionNumber: nextVersion } };
  } catch (e) {
    console.error("uploadNewVersionAction:", e);
    return { success: false as const, error: "Gagal mengunggah versi baru." };
  }
}

// ─── restoreVersionAction ─────────────────────────────────────────────────────
// Jadikan versi lama sebagai current version.

export async function restoreVersionAction(
  slug:      string,
  docId:     string,
  versionId: string,
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };

  const { db, schema } = createTenantDb(slug);

  try {
    // Versi wajib milik dokumen ini
    const [ver] = isValidUuid(docId) && isValidUuid(versionId)
      ? await db
          .select({ id: schema.documentVersions.id })
          .from(schema.documentVersions)
          .where(and(eq(schema.documentVersions.id, versionId), eq(schema.documentVersions.documentId, docId)))
          .limit(1)
      : [];
    if (!ver) return { success: false as const, error: "Versi tidak ditemukan." };

    await db
      .update(schema.documents)
      .set({ currentVersionId: versionId, updatedAt: new Date() })
      .where(eq(schema.documents.id, docId));

    revalidatePath(`/app/${slug}/dokumen/${docId}`);
    return { success: true as const };
  } catch (e) {
    console.error("restoreVersionAction:", e);
    return { success: false as const, error: "Gagal restore versi." };
  }
}

// ─── deleteDocumentAction ─────────────────────────────────────────────────────

export async function deleteDocumentAction(slug: string, docId: string) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canDelete(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };

  const { db, schema } = createTenantDb(slug);

  if (!isValidUuid(docId)) return { success: false as const, error: "Dokumen tidak ditemukan." };

  try {
    const keys = (await db.select({ key: schema.documentVersions.privateKey }).from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, docId))).flatMap((v) => (v.key ? [v.key] : []));
    await db.delete(schema.documents).where(eq(schema.documents.id, docId));
    // File privat ikut dihapus, kecuali masih dipakai versi lain. Gagal hapus = disapu cron pembersih.
    for (const key of new Set(keys)) {
      const [still] = await db.select({ id: schema.documentVersions.id }).from(schema.documentVersions)
        .where(eq(schema.documentVersions.privateKey, key)).limit(1);
      if (!still) await deletePrivate(slug, key).catch((e) => console.error("hapus file dokumen:", e));
    }
    revalidatePath(`/app/${slug}/dokumen/semua`);
    return { success: true as const };
  } catch (e) {
    console.error("deleteDocumentAction:", e);
    return { success: false as const, error: "Gagal menghapus dokumen." };
  }
}

// ─── createDocumentCategoryAction ────────────────────────────────────────────

export async function createDocumentCategoryAction(
  slug: string,
  data: { name: string; parentId?: string | null; metaTitle?: string | null; metaDesc?: string | null },
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };
  if (!data.name?.trim()) return { success: false as const, error: "Nama kategori wajib diisi." };

  const { db, schema } = createTenantDb(slug);

  const catSlug = data.name.trim().toLowerCase()
    .replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");

  try {
    const [cat] = await db
      .insert(schema.documentCategories)
      .values({
        name:      data.name.trim(),
        slug:      catSlug,
        parentId:  data.parentId || null,
        metaTitle: data.metaTitle || null,
        metaDesc:  data.metaDesc  || null,
      })
      .returning({ id: schema.documentCategories.id, name: schema.documentCategories.name });

    revalidatePath(`/app/${slug}/dokumen/kategori`);
    return { success: true as const, data: cat };
  } catch (e: unknown) {
    if (e instanceof Error && e.message.includes("unique")) {
      return { success: false as const, error: "Slug kategori sudah dipakai." };
    }
    console.error("createDocumentCategoryAction:", e);
    return { success: false as const, error: "Gagal membuat kategori." };
  }
}

// ─── updateDocumentCategoryAction ────────────────────────────────────────────

export async function updateDocumentCategoryAction(
  slug:   string,
  catId:  string,
  data:   { name: string; parentId?: string | null; sortOrder?: number; metaTitle?: string | null; metaDesc?: string | null },
) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canEdit(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };
  if (!data.name?.trim()) return { success: false as const, error: "Nama kategori wajib diisi." };

  const { db, schema } = createTenantDb(slug);

  const catSlug = data.name.trim().toLowerCase()
    .replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");

  try {
    await db
      .update(schema.documentCategories)
      .set({
        name:      data.name.trim(),
        slug:      catSlug,
        parentId:  data.parentId || null,
        sortOrder: data.sortOrder ?? 0,
        metaTitle: data.metaTitle || null,
        metaDesc:  data.metaDesc  || null,
      })
      .where(eq(schema.documentCategories.id, catId));

    revalidatePath(`/app/${slug}/dokumen/kategori`);
    return { success: true as const };
  } catch (e) {
    console.error("updateDocumentCategoryAction:", e);
    return { success: false as const, error: "Gagal memperbarui kategori." };
  }
}

// ─── deleteDocumentCategoryAction ────────────────────────────────────────────
// Guard: cek tidak ada dokumen (termasuk di subcategory) yang pakai kategori ini.

export async function deleteDocumentCategoryAction(slug: string, catId: string) {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false as const, error: "Unauthorized" };
  if (!canDelete(access.tenantUser, "dokumen")) return { success: false as const, error: "Akses ditolak." };

  const { db, schema } = createTenantDb(slug);

  try {
    // Kumpulkan semua ID kategori (self + subcategories langsung)
    const subcats = await db
      .select({ id: schema.documentCategories.id })
      .from(schema.documentCategories)
      .where(eq(schema.documentCategories.parentId, catId));

    const allIds = [catId, ...subcats.map((c) => c.id)];

    const [{ total }] = await db
      .select({ total: count() })
      .from(schema.documents)
      .where(inArray(schema.documents.categoryId, allIds));

    if (Number(total) > 0) {
      return {
        success: false as const,
        error: `Kategori masih digunakan oleh ${total} dokumen. Pindahkan dokumen dulu sebelum menghapus.`,
      };
    }

    // Hapus subcategories dulu, baru induk
    if (subcats.length > 0) {
      await db
        .delete(schema.documentCategories)
        .where(eq(schema.documentCategories.parentId, catId));
    }
    await db.delete(schema.documentCategories).where(eq(schema.documentCategories.id, catId));

    revalidatePath(`/app/${slug}/dokumen/kategori`);
    return { success: true as const };
  } catch (e) {
    console.error("deleteDocumentCategoryAction:", e);
    return { success: false as const, error: "Gagal menghapus kategori." };
  }
}
