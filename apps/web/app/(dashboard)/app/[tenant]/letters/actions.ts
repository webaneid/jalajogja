"use server";

import { documentFontChoice, documentFonts } from "@/lib/fonts";
import { freezeSignedFonts } from "@/lib/document-fonts.server";
import { currentOfficer } from "@/lib/officer-term.server";
import type { TenantUserForPermission } from "@/lib/permissions";
import { createTenantDb, getSettings, upsertSetting, db, members, contacts, refRegencies } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, canDelete, canWrite, getPermission, hasReadAccess } from "@/lib/permissions";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq, sql, and, isNull, inArray } from "drizzle-orm";
import { encryptPii } from "@jalajogja/db";
import { assignedSigners, signatureSourceId, withUnsignedLetter, letterContentHash, letterPdfKey, SIGNED_LOCK_MESSAGE } from "@/lib/letter-content.server";
import { deletePrivate, deleteLegacyLetterPdf } from "@/lib/minio";
import { safeMargin, safeImageUrl } from "@/lib/letter-safety";
import { actorName, dropLetterPdf, logLetter, nextSequence, nextUnusedNumber } from "@/lib/letter-access.server";
import { scanList } from "@/lib/letter-scan";
import { sendMailForTenant } from "@/lib/mail-dispatch.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { OFFICER_MARK, RECIPIENT_MARK, replaceMark } from "@/lib/letter-consent";
import { recipientData, tenantMemberNames } from "@/lib/letter-recipient.server";
import { isUuid } from "@/lib/address-book";
import { withVariables } from "@/lib/letter-variables";
import { recipientDataFromMergeFields } from "@/lib/letter-content.server";
import { buildMergeContext, resolveMergeFields } from "@/lib/letter-merge";
import { renderBody } from "@/lib/letter-render";
import { revalidatePath } from "next/cache";
import { createHash, randomUUID } from "crypto";
import { notifyWa, waAppUrl } from "@/lib/wa-notify";
import { normalizePhone } from "@/lib/phone";
import {
  resolveLetterNumberFormat,
  resolveSequenceCategory,
  DEFAULT_LETTER_CONFIG,
  type LetterNumberConfig,
} from "@/lib/letter-number";

/** Kunci tautan bagikan (share.*) tidak pernah diterima dari klien; yang sudah ada dipertahankan. */
const withShare = (client: Record<string, string>, current: unknown): Record<string, string> => Object.fromEntries([
  ...Object.entries(client).filter(([k]) => !k.startsWith("share.")),
  ...Object.entries((current ?? {}) as Record<string, string>).filter(([k]) => k.startsWith("share.")),
]);

// ─── Types ─────────────────────────────────────────────────────────────────

export type LetterData = {
  type:           "outgoing" | "incoming" | "internal";
  typeId?:        string | null;
  templateId?:    string | null;
  subject:        string;
  body?:          string | null;
  mergeFields?:   Record<string, string>;
  attachmentLabel?: string | null;
  sender:         string;
  recipient:      string;
  letterDate:     string;        // ISO date string
  receivedDate?:  string | null; // surat masuk
  agendaNumber?:  string | null; // surat masuk; kosong = dibuat otomatis
  status?:        "draft" | "sent" | "received" | "archived";
  paperSize?:     "A4" | "F4" | "Letter";
  letterNumber?:  string | null;
  issuerOfficerId?: string | null;
  signatureLayout?:   string | null;
  signatureShowDate?: boolean;
  contactId?: string | null;     // pengirim (masuk) / tujuan (keluar) dari Kontak
};

export type LetterTypeData = {
  name:            string;
  code?:           string | null;
  defaultCategory: string;
  isActive:        boolean;
  sortOrder:       number;
  identitasLayout: "layout1" | "layout2" | "layout3";
  showLampiran:    boolean;
  dateFormat:      "masehi" | "masehi_hijri" | null;
};

export type LetterTemplateData = {
  name:     string;
  type:     "outgoing" | "internal";
  subject?: string | null;
  body?:    string | null;
  isActive: boolean;
};

export type LetterContactData = {
  name:           string;
  title?:         string | null;
  organization?:  string | null;
  addressDetail?: string | null;
  provinceId?:    number | null;
  regencyId?:     number | null;
  districtId?:    number | null;
  villageId?:     number | null;
  email?:         string | null;
  phone?:         string | null;
  memberId?:      string | null;
};

async function isArchiveLetter(slug: string, letterId: string): Promise<boolean> {
  // Bentuk ID tidak baku (mis. tanpa tanda hubung) tetap diterima Postgres — tolak, jangan loloskan
  if (!isUuid(letterId)) return true;
  const { db: tenantDb, schema } = createTenantDb(slug);
  const [row] = await tenantDb.select({ a: schema.letters.isArchive }).from(schema.letters).where(eq(schema.letters.id, letterId)).limit(1);
  return !!row?.a;
}

// ─── Letter Number Generator ────────────────────────────────────────────────

// Level "Sendiri" hanya boleh mengubah surat buatannya; Edit/Full boleh semua
async function mayEditLetter(user: TenantUserForPermission & { id: string }, slug: string, letterId: string): Promise<boolean> {
  if (canEdit(user, "surat")) return true;
  if (getPermission(user, "surat") !== "own") return false;
  const { db: tenantDb, schema } = createTenantDb(slug);
  const [row] = await tenantDb.select({ by: schema.letters.createdBy }).from(schema.letters)
    .where(eq(schema.letters.id, letterId)).limit(1);
  return row?.by === user.id;
}

export async function getNextLetterNumberAction(
  slug: string,
  type: "outgoing" | "incoming" | "internal",
  opts: {
    typeCode?:    string | null;   // dari letter_types.code
    issuerCode?:  string | null;   // dari divisions.code officer yang dipilih
    letterDate?:  string | null;   // ISO date string, default = today
  } = {}
): Promise<{ success: true; number: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canWrite(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  // Baca config format nomor dari settings
  const generalSettings = await getSettings(tenantClient, "general");
  const rawConfig = (generalSettings["letter_config"] as Partial<LetterNumberConfig> | undefined) ?? {};
  const config: LetterNumberConfig = {
    number_format:  rawConfig.number_format  ?? DEFAULT_LETTER_CONFIG.number_format,
    org_code:       rawConfig.org_code       ?? DEFAULT_LETTER_CONFIG.org_code,
    number_padding: rawConfig.number_padding ?? DEFAULT_LETTER_CONFIG.number_padding,
  };

  const issuerCode = opts.issuerCode?.trim() ?? "";
  const category   = resolveSequenceCategory(config.number_format, issuerCode).toUpperCase();
  const date       = opts.letterDate ? new Date(opts.letterDate) : new Date();
  const year       = date.getFullYear();

  try {
    const number = await nextUnusedNumber(tenantClient, year, type, category, (n) => resolveLetterNumberFormat(config.number_format, {
      number:     n,
      padding:    config.number_padding,
      typeCode:   opts.typeCode?.trim()  ?? "",
      orgCode:    config.org_code,
      issuerCode,
      date,
    }));

    return { success: true, number };
  } catch (err) {
    console.error("[getNextLetterNumberAction]", err);
    return { success: false, error: "Gagal generate nomor surat." };
  }
}

/**
 * {{recipient.nik}} mencetak NIK anggota ke surat: hanya yang memang boleh melihat NIK yang boleh menulis
 * surat berisi variabel itu (izin anggota, atau pengelola surat). JSON diurai dulu supaya escape tidak lolos.
 */
function nikBlocked(user: TenantUserForPermission, body: string | null | undefined): boolean {
  if (!body || hasReadAccess(user, "anggota") || canEdit(user, "surat")) return false;
  let text = body;
  try { text = JSON.stringify(JSON.parse(body)); } catch { /* HTML lama */ }
  return text.includes("recipient.nik");
}
const ARCHIVE_DENIED = "Data Lama hanya dokumentasi: tidak bisa dikirim massal atau ditandatangani.";
const NIK_DENIED = "Variabel {{recipient.nik}} hanya boleh dipakai oleh pengelola surat atau yang punya akses data anggota.";

// ─── Surat Keluar & Nota Dinas: Pre-create draft ───────────────────────────

export async function createLetterDraftAction(
  slug: string,
  type: "outgoing" | "internal"
): Promise<{ success: true; letterId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canWrite(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const userId = access.userId;
    // Cari user record di tenant schema
    const [tenantUser] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, userId))
      .limit(1);

    if (!tenantUser) return { success: false, error: "User tidak ditemukan di tenant." };

    const [letter] = await tenantDb
      .insert(schema.letters)
      .values({
        type,
        subject: "",
        sender: "",
        recipient: "",
        letterDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
        status: "draft",
        createdBy: tenantUser.id,
      })
      .returning({ id: schema.letters.id });

    return { success: true, letterId: letter.id };
  } catch (err) {
    console.error("[createLetterDraftAction]", err);
    return { success: false, error: "Gagal membuat draft surat." };
  }
}

// ─── Surat Keluar / Nota: Create langsung dengan data (tanpa pre-create) ─────

export async function createLetterAction(
  slug: string,
  type: "outgoing" | "internal",
  data: Omit<LetterData, "type">
): Promise<{ success: true; letterId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canWrite(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  if (!data.subject.trim()) return { success: false, error: "Subjek surat wajib diisi." };
  if (!data.letterDate) return { success: false, error: "Tanggal surat wajib diisi." };

  if (nikBlocked(access.tenantUser, data.body)) return { success: false, error: NIK_DENIED };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const [tenantUser] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, access.userId))
      .limit(1);

    if (!tenantUser) return { success: false, error: "User tidak ditemukan di tenant." };

    const [letter] = await tenantDb
      .insert(schema.letters)
      .values({
        type,
        typeId:           data.typeId           || null,
        templateId:       data.templateId        || null,
        subject:          data.subject.trim(),
        body:             data.body              || null,
        mergeFields:      withShare(data.mergeFields || {}, {}),
        sender:           data.sender?.trim()    || "",
        recipient:        data.recipient?.trim() || "",
        letterDate:       data.letterDate,
        letterNumber:     data.letterNumber?.trim() || null,
        issuerOfficerId:  data.issuerOfficerId   || null,
        // Selalu draf dulu; "Kirim/Arsipkan" lewat updateLetterStatusAction setelah tersimpan
        status:           "draft",
        paperSize:        data.paperSize         || "A4",
        attachmentLabel:  data.attachmentLabel   || null,
        contactId:        await ownContact({ db: tenantDb, schema }, data.contactId),
        ...(data.signatureLayout ? { signatureLayout: data.signatureLayout as "single-center" | "single-left" | "single-right" | "double" | "triple-row" | "triple-pyramid" | "double-with-witnesses" } : {}),
        ...(data.signatureShowDate !== undefined && { signatureShowDate: data.signatureShowDate }),
        createdBy:        tenantUser.id,
      })
      .returning({ id: schema.letters.id });

    revalidatePath(`/app/${slug}/letters/${type === "outgoing" ? "keluar" : "nota"}`);
    return { success: true, letterId: letter.id };
  } catch (err) {
    if (numberTaken(err)) return { success: false, error: NUMBER_TAKEN };
    console.error("[createLetterAction]", err);
    return { success: false, error: "Gagal menyimpan surat." };
  }
}

// ─── Surat yang dicatat: surat masuk, dan Data Lama (keluar/masuk) ─────────

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const NUMBER_TAKEN = "Nomor surat ini sudah dipakai surat keluar lain.";
const numberTaken = (err: unknown) => /letters_number_unique/.test(String((err as { cause?: unknown })?.cause ?? err));

/** Kontak harus milik tenant ini. */
async function ownContact({ db: tdb, schema }: ReturnType<typeof createTenantDb>, id: string | null | undefined): Promise<string | null> {
  if (!id || !isUuid(id)) return null;
  const [row] = await tdb.select({ id: schema.letterContacts.id }).from(schema.letterContacts).where(eq(schema.letterContacts.id, id)).limit(1);
  return row?.id ?? null;
}

export async function createRecordedLetterAction(
  slug: string,
  direction: "incoming" | "outgoing",
  data: Omit<LetterData, "type">,
  isArchive: boolean,
): Promise<{ success: true; letterId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canWrite(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  if (direction !== "incoming" && direction !== "outgoing") return { success: false, error: "Jenis surat tidak dikenal." };
  // Surat keluar buatan aplikasi punya jalurnya sendiri — di sini hanya Data Lama
  const archive = direction === "outgoing" || isArchive === true;
  const incoming = direction === "incoming";
  if (!data.subject.trim()) return { success: false, error: "Perihal surat wajib diisi." };
  if (incoming && !data.sender.trim()) return { success: false, error: "Pengirim wajib diisi." };
  if (!incoming && !data.recipient.trim()) return { success: false, error: "Tujuan surat wajib diisi." };
  if (!isDate(data.letterDate)) return { success: false, error: "Tanggal surat wajib diisi." };
  if (data.receivedDate && !isDate(data.receivedDate)) return { success: false, error: "Tanggal diterima tidak valid." };

  if (nikBlocked(access.tenantUser, data.body)) return { success: false, error: NIK_DENIED };

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  try {
    const [tenantUser] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, access.userId))
      .limit(1);

    if (!tenantUser) return { success: false, error: "User tidak ditemukan di tenant." };

    const receivedDate = incoming ? (data.receivedDate || data.letterDate) : null;
    // Data Lama tidak memakai nomor agenda otomatis, supaya urutan agenda berjalan tidak tergeser
    const agendaNumber = !incoming ? null : data.agendaNumber?.trim()
      || (archive ? null : `${String(await nextSequence(tenantClient, Number(receivedDate!.slice(0, 4)), "incoming", "AGENDA")).padStart(3, "0")}/${receivedDate!.slice(0, 4)}`);

    const [letter] = await tenantDb
      .insert(schema.letters)
      .values({
        type:        direction,
        isArchive:   archive,
        contactId:   await ownContact(tenantClient, data.contactId),
        receivedDate,
        agendaNumber,
        typeId:      data.typeId      || null,
        subject:     data.subject.trim(),
        body:        data.body        || null,
        sender:      data.sender.trim(),
        recipient:   data.recipient?.trim() || "",
        letterDate:  data.letterDate,
        letterNumber: data.letterNumber?.trim() || null,
        status:      incoming ? "received" : "sent",
        createdBy:   tenantUser.id,
      })
      .returning({ id: schema.letters.id });

    await logLetter(tenantClient, letter.id, await actorName(access),
      archive ? "Data lama dicatat" : "Surat masuk dicatat", agendaNumber ?? data.letterNumber);
    revalidatePath(`/app/${slug}/letters/${incoming ? "masuk" : "keluar"}`);
    return { success: true, letterId: letter.id };
  } catch (err) {
    if (numberTaken(err)) return { success: false, error: NUMBER_TAKEN };
    console.error("[createRecordedLetterAction]", err);
    return { success: false, error: "Gagal mencatat surat." };
  }
}

// ─── Update Letter ────────────────────────────────────────────────────────

export async function updateLetterAction(
  slug: string,
  letterId: string,
  data: Partial<LetterData>
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(await mayEditLetter(access.tenantUser, slug, letterId))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const [existing] = await tenantDb
      .select({
        id: schema.letters.id, type: schema.letters.type, isBulk: schema.letters.isBulk, bulkParentId: schema.letters.bulkParentId,
        letterNumber: schema.letters.letterNumber, recipient: schema.letters.recipient, mergeFields: schema.letters.mergeFields,
        body: schema.letters.body,
      })
      .from(schema.letters)
      .where(eq(schema.letters.id, letterId))
      .limit(1);

    if (!existing) return { success: false, error: "Surat tidak ditemukan." };

    if ((data.body !== undefined || data.mergeFields !== undefined) && nikBlocked(access.tenantUser, data.body ?? existing.body)) {
      return { success: false, error: NIK_DENIED };
    }

    // Salinan per penerima: nomor dan penerimanya ditetapkan server (ikut memakai tanda tangan induk)
    if (existing.bulkParentId) {
      const recipientKeys = (m: unknown) => JSON.stringify(Object.entries((m ?? {}) as Record<string, unknown>)
        .filter(([k]) => k.startsWith("recipient")).sort());
      if ((data.letterNumber !== undefined && (data.letterNumber?.trim() || null) !== existing.letterNumber)
        || (data.recipient !== undefined && data.recipient.trim() !== existing.recipient)
        || (data.mergeFields !== undefined && recipientKeys(data.mergeFields) !== recipientKeys(existing.mergeFields))) {
        return { success: false, error: "Nomor dan penerima salinan tidak bisa diubah. Hapus salinannya, lalu tambahkan lagi penerimanya." };
      }
    }

    const contactId = data.contactId === undefined ? undefined : await ownContact({ db: tenantDb, schema }, data.contactId);

    const done = await withUnsignedLetter({ db: tenantDb, schema }, letterId, async (tx) => {
      await tx
        .update(schema.letters)
        .set({
          ...(contactId !== undefined && { contactId }),
          ...(data.typeId     !== undefined && { typeId:     data.typeId     || null }),
          ...(data.templateId !== undefined && { templateId: data.templateId || null }),
          ...(data.subject    !== undefined && { subject:    data.subject.trim() }),
          ...(data.body       !== undefined && { body:       data.body }),
          ...(data.mergeFields !== undefined && { mergeFields: withShare(data.mergeFields, existing.mergeFields) }),
            ...(data.attachmentLabel !== undefined && { attachmentLabel: data.attachmentLabel ?? null }),
          ...(data.sender     !== undefined && { sender:     data.sender.trim() }),
          ...(data.recipient  !== undefined && { recipient:  data.recipient.trim() }),
          ...(data.letterDate !== undefined && { letterDate: data.letterDate }),
        ...(data.receivedDate !== undefined && { receivedDate: data.receivedDate || null }),
        ...(data.agendaNumber !== undefined && { agendaNumber: data.agendaNumber?.trim() || null }),
          ...(data.letterNumber !== undefined && { letterNumber: data.letterNumber?.trim() || null }),
          ...(data.paperSize  !== undefined && { paperSize:  data.paperSize }),
          ...(data.issuerOfficerId !== undefined && { issuerOfficerId: data.issuerOfficerId || null }),
          ...(data.signatureLayout   !== undefined && { signatureLayout:   (data.signatureLayout || "double") as "single-center" | "single-left" | "single-right" | "double" | "triple-row" | "triple-pyramid" | "double-with-witnesses" }),
          ...(data.signatureShowDate !== undefined && { signatureShowDate: data.signatureShowDate }),
          updatedAt: new Date(),
        })
        .where(eq(schema.letters.id, letterId));
    });
    if (done.locked) return { success: false, error: SIGNED_LOCK_MESSAGE };

    await dropLetterPdf({ db: tenantDb, schema }, slug, letterId);
    await logLetter({ db: tenantDb, schema }, letterId, await actorName(access), "Surat diubah", data.subject);
    // Salinan per penerima yang belum dikirim/ditandatangani ikut isi induk (hanya pengelola surat)
    if (existing.isBulk && canEdit(access.tenantUser, "surat")) await syncDraftCopies({ db: tenantDb, schema }, slug, letterId);

    const path = existing.type === "incoming"
      ? `/app/${slug}/letters/masuk`
      : existing.type === "internal"
        ? `/app/${slug}/letters/nota`
        : `/app/${slug}/letters/keluar`;
    revalidatePath(path);
    return { success: true };
  } catch (err) {
    if (numberTaken(err)) return { success: false, error: NUMBER_TAKEN };
    console.error("[updateLetterAction]", err);
    return { success: false, error: "Gagal menyimpan surat." };
  }
}

/** Samakan salinan draf dengan induknya. Data penerima dan nomor salinan tidak disentuh. */
async function syncDraftCopies(tenant: ReturnType<typeof createTenantDb>, slug: string, parentId: string) {
  const { db: tenantDb, schema } = tenant;
  const [parent] = await tenantDb.select().from(schema.letters).where(eq(schema.letters.id, parentId)).limit(1);
  if (!parent) return;
  const copies = await tenantDb.select({ id: schema.letters.id, mergeFields: schema.letters.mergeFields })
    .from(schema.letters)
    .where(and(eq(schema.letters.bulkParentId, parentId), eq(schema.letters.status, "draft")));
  for (const copy of copies) {
    const done = await withUnsignedLetter(tenant, copy.id, async (tx) => {
      await tx.update(schema.letters).set({
        typeId: parent.typeId, subject: parent.subject, body: parent.body, sender: parent.sender,
        letterDate: parent.letterDate, paperSize: parent.paperSize,
        signatureLayout: parent.signatureLayout, signatureShowDate: parent.signatureShowDate,
        // Salinan bernomor sama ikut bila nomor induk berubah
        ...((copy.mergeFields as Record<string, string> | null)?.["recipient.numbering"] === "same" && { letterNumber: parent.letterNumber }), attachmentLabel: parent.attachmentLabel,
        mergeFields: withVariables(copy.mergeFields, parent.mergeFields), updatedAt: new Date(),
      }).where(and(eq(schema.letters.id, copy.id), eq(schema.letters.status, "draft")));
    });
    if (!done.locked) await dropLetterPdf(tenant, slug, copy.id);
  }
}

// ─── Update Status ────────────────────────────────────────────────────────

export async function updateLetterStatusAction(
  slug: string,
  letterId: string,
  status: "draft" | "sent" | "received" | "archived"
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(await mayEditLetter(access.tenantUser, slug, letterId))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const apply = (tx: Pick<typeof tenantDb, "update">) => tx
      .update(schema.letters)
      .set({ status, updatedAt: new Date() })
      .where(eq(schema.letters.id, letterId));

    // Kembali ke draf = membuka isi lagi
    if (status === "draft") {
      const done = await withUnsignedLetter({ db: tenantDb, schema }, letterId, async (tx) => { await apply(tx); });
      if (done.locked) return { success: false, error: "Surat yang sudah ditandatangani tidak bisa dikembalikan ke draf." };
    } else {
      await apply(tenantDb);
    }
    await logLetter({ db: tenantDb, schema }, letterId, await actorName(access), "Status diubah", status);

    revalidatePath(`/app/${slug}/letters`);
    return { success: true };
  } catch (err) {
    console.error("[updateLetterStatusAction]", err);
    return { success: false, error: "Gagal update status surat." };
  }
}

// ─── Delete Letter ────────────────────────────────────────────────────────

export async function deleteLetterAction(
  slug: string,
  letterId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canDelete(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const done = await withUnsignedLetter({ db: tenantDb, schema }, letterId, async (tx, ids) => {
      const files = await tx.select({ id: schema.letters.id, pdfUrl: schema.letters.pdfUrl, subject: schema.letters.subject, scans: schema.letters.attachmentUrls })
        .from(schema.letters).where(inArray(schema.letters.id, ids));
      // Hapus signatures dulu (CASCADE seharusnya handle ini, tapi eksplisit lebih aman)
      await tx.delete(schema.letterSignatures).where(inArray(schema.letterSignatures.letterId, ids));
      await tx.delete(schema.letters).where(eq(schema.letters.id, letterId));
      return files;
    }, true);
    if (done.locked) {
      return { success: false, error: "Surat ini atau salinannya sudah ditandatangani, tidak bisa dihapus. Arsipkan saja." };
    }
    // Surat sudah terhapus — gagal membersihkan berkas tidak membatalkannya
    await Promise.all(done.value.flatMap((f) => [
      deletePrivate(slug, letterPdfKey(f.id)),
      deleteLegacyLetterPdf(slug, f.pdfUrl),
      ...scanList(f.scans, f.id).map((x) => deletePrivate(slug, x.key)),
    ])).catch((err) => console.error("[deleteLetterAction] berkas", err));

    const actor = await actorName(access);
    for (const f of done.value) await logLetter({ db: tenantDb, schema }, f.id, actor, "Surat dihapus", f.subject);

    revalidatePath(`/app/${slug}/letters`);
    return { success: true };
  } catch (err) {
    console.error("[deleteLetterAction]", err);
    return { success: false, error: "Gagal menghapus surat." };
  }
}

// ─── Letter Types CRUD ────────────────────────────────────────────────────

export async function createLetterTypeAction(
  slug: string,
  data: LetterTypeData
): Promise<{ success: true; typeId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama jenis surat wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const [type] = await tenantDb
      .insert(schema.letterTypes)
      .values({
        name:            data.name.trim(),
        code:            data.code?.trim() || null,
        defaultCategory: data.defaultCategory.trim() || "UMUM",
        isActive:        data.isActive,
        sortOrder:       data.sortOrder,
        identitasLayout: data.identitasLayout,
        showLampiran:    data.showLampiran,
        dateFormat:      data.dateFormat ?? null,
      })
      .returning({ id: schema.letterTypes.id });

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true, typeId: type.id };
  } catch (err) {
    console.error("[createLetterTypeAction]", err);
    return { success: false, error: "Gagal membuat jenis surat." };
  }
}

export async function updateLetterTypeAction(
  slug: string,
  typeId: string,
  data: LetterTypeData
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama jenis surat wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    await tenantDb
      .update(schema.letterTypes)
      .set({
        name:            data.name.trim(),
        code:            data.code?.trim() || null,
        defaultCategory: data.defaultCategory.trim() || "UMUM",
        isActive:        data.isActive,
        sortOrder:       data.sortOrder,
        identitasLayout: data.identitasLayout,
        showLampiran:    data.showLampiran,
        dateFormat:      data.dateFormat ?? null,
        updatedAt:       new Date(),
      })
      .where(eq(schema.letterTypes.id, typeId));

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true };
  } catch (err) {
    console.error("[updateLetterTypeAction]", err);
    return { success: false, error: "Gagal update jenis surat." };
  }
}

export async function deleteLetterTypeAction(
  slug: string,
  typeId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canDelete(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    // Cek apakah masih dipakai
    const [used] = await tenantDb
      .select({ id: schema.letters.id })
      .from(schema.letters)
      .where(eq(schema.letters.typeId, typeId))
      .limit(1);

    if (used) return { success: false, error: "Jenis surat masih digunakan oleh surat yang ada." };

    await tenantDb
      .delete(schema.letterTypes)
      .where(eq(schema.letterTypes.id, typeId));

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true };
  } catch (err) {
    console.error("[deleteLetterTypeAction]", err);
    return { success: false, error: "Gagal menghapus jenis surat." };
  }
}

// ─── Letter Templates CRUD ────────────────────────────────────────────────

export async function createLetterTemplateAction(
  slug: string,
  data: LetterTemplateData
): Promise<{ success: true; templateId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama template wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const [template] = await tenantDb
      .insert(schema.letterTemplates)
      .values({
        name:     data.name.trim(),
        type:     data.type,
        subject:  data.subject?.trim() || null,
        body:     data.body            || null,
        isActive: data.isActive,
      })
      .returning({ id: schema.letterTemplates.id });

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true, templateId: template.id };
  } catch (err) {
    console.error("[createLetterTemplateAction]", err);
    return { success: false, error: "Gagal membuat template surat." };
  }
}

export async function updateLetterTemplateAction(
  slug: string,
  templateId: string,
  data: LetterTemplateData
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama template wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    await tenantDb
      .update(schema.letterTemplates)
      .set({
        name:      data.name.trim(),
        type:      data.type,
        subject:   data.subject?.trim() || null,
        body:      data.body            || null,
        isActive:  data.isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.letterTemplates.id, templateId));

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true };
  } catch (err) {
    console.error("[updateLetterTemplateAction]", err);
    return { success: false, error: "Gagal update template surat." };
  }
}

export async function deleteLetterTemplateAction(
  slug: string,
  templateId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canDelete(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    // Cek apakah masih dipakai
    const [used] = await tenantDb
      .select({ id: schema.letters.id })
      .from(schema.letters)
      .where(eq(schema.letters.templateId, templateId))
      .limit(1);

    if (used) return { success: false, error: "Template masih digunakan oleh surat yang ada." };

    await tenantDb
      .delete(schema.letterTemplates)
      .where(eq(schema.letterTemplates.id, templateId));

    revalidatePath(`/app/${slug}/letters/template`);
    return { success: true };
  } catch (err) {
    console.error("[deleteLetterTemplateAction]", err);
    return { success: false, error: "Gagal menghapus template surat." };
  }
}

// ─── Letter Contacts CRUD ────────────────────────────────────────────────

export async function createLetterContactAction(
  slug: string,
  data: LetterContactData
): Promise<{ success: true; contactId: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama kontak wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const [contact] = await tenantDb
      .insert(schema.letterContacts)
      .values({
        name:          data.name.trim(),
        title:         data.title?.trim()         || null,
        organization:  data.organization?.trim()  || null,
        addressDetail: data.addressDetail?.trim() || null,
        provinceId:    data.provinceId            ?? null,
        regencyId:     data.regencyId             ?? null,
        districtId:    data.districtId            ?? null,
        villageId:     data.villageId             ?? null,
        email:         data.email?.trim()         || null,
        phone:         normalizePhone(data.phone),
        memberId:      data.memberId              || null,
      })
      .returning({ id: schema.letterContacts.id });

    return { success: true, contactId: contact.id };
  } catch (err) {
    console.error("[createLetterContactAction]", err);
    return { success: false, error: "Gagal menyimpan kontak surat." };
  }
}

export async function updateLetterContactAction(
  slug: string,
  contactId: string,
  data: LetterContactData
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canEdit(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };
  if (!data.name.trim()) return { success: false, error: "Nama kontak wajib diisi." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    await tenantDb
      .update(schema.letterContacts)
      .set({
        name:          data.name.trim(),
        title:         data.title?.trim()         || null,
        organization:  data.organization?.trim()  || null,
        addressDetail: data.addressDetail?.trim() || null,
        provinceId:    data.provinceId            ?? null,
        regencyId:     data.regencyId             ?? null,
        districtId:    data.districtId            ?? null,
        villageId:     data.villageId             ?? null,
        email:         data.email?.trim()         || null,
        phone:         normalizePhone(data.phone),
        memberId:      data.memberId              || null,
        updatedAt:     new Date(),
      })
      .where(eq(schema.letterContacts.id, contactId));

    return { success: true };
  } catch (err) {
    console.error("[updateLetterContactAction]", err);
    return { success: false, error: "Gagal update kontak surat." };
  }
}

export async function deleteLetterContactAction(
  slug: string,
  contactId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!(canDelete(access.tenantUser, "surat"))) return { success: false, error: "Akses ditolak." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    await tenantDb
      .delete(schema.letterContacts)
      .where(eq(schema.letterContacts.id, contactId));

    return { success: true };
  } catch (err) {
    console.error("[deleteLetterContactAction]", err);
    return { success: false, error: "Gagal menghapus kontak surat." };
  }
}

export async function removeSignatureAction(
  slug: string,
  signatureId: string
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };

  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Hanya admin yang bisa menghapus tanda tangan." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    // TTD yang sudah dibubuhkan tidak bisa dibuang: QR yang beredar harus tetap sah
    const removed = await tenantDb
      .delete(schema.letterSignatures)
      .where(and(eq(schema.letterSignatures.id, signatureId), isNull(schema.letterSignatures.signedAt)))
      .returning({ id: schema.letterSignatures.id });
    if (!removed.length) return { success: false, error: "Tanda tangan yang sudah dibubuhkan tidak bisa dihapus." };

    revalidatePath(`/app/${slug}/letters`);
    return { success: true };
  } catch (err) {
    console.error("[removeSignatureAction]", err);
    return { success: false, error: "Gagal menghapus tanda tangan." };
  }
}

// ─── Assign Signer Slot ───────────────────────────────────────────────────────
// Membuat atau mengupdate slot TTD — signedAt null, signingToken di-generate
// Admin assign officer ke slot sebelum TTD dilakukan

export async function assignSignerSlotAction(
  slug:        string,
  letterId:    string,
  slotOrder:   number,
  slotSection: "main" | "witnesses",
  officerId:   string,
  role:        "signer" | "approver" | "witness"
): Promise<
  | { success: true; signingToken: string; signatureId: string }
  | { success: false; error: string }
> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };

  // Hanya admin/sekretaris yang bisa assign slot
  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Tidak punya izin assign penandatangan." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);

  if (await isArchiveLetter(slug, letterId)) return { success: false, error: ARCHIVE_DENIED };

  try {
    // Cek officer exists
    const [officer] = await tenantDb
      .select({ id: schema.officers.id })
      .from(schema.officers)
      .where(eq(schema.officers.id, officerId))
      .limit(1);
    if (!officer) return { success: false, error: "Pengurus tidak ditemukan." };

    // Cek apakah slot ini sudah ada (letter + order + section)
    const [existing] = await tenantDb
      .select({ id: schema.letterSignatures.id })
      .from(schema.letterSignatures)
      .where(
        and(
          eq(schema.letterSignatures.letterId, letterId),
          eq(schema.letterSignatures.slotOrder, slotOrder),
          eq(schema.letterSignatures.slotSection, slotSection)
        )
      )
      .limit(1);

    const signingToken          = randomUUID();
    const signingTokenExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 hari

    if (existing) {
      // Update slot yang sudah ada — ganti officer + role + reset token
      // Jika sudah TTD (signedAt tidak null), tolak perubahan
      const [slot] = await tenantDb
        .select({ signedAt: schema.letterSignatures.signedAt })
        .from(schema.letterSignatures)
        .where(eq(schema.letterSignatures.id, existing.id))
        .limit(1);

      if (slot?.signedAt) {
        return { success: false, error: "Slot ini sudah ditandatangani, tidak bisa diubah." };
      }

      await tenantDb
        .update(schema.letterSignatures)
        .set({ officerId, role, signingToken, signingTokenExpiresAt })
        .where(and(eq(schema.letterSignatures.id, existing.id), isNull(schema.letterSignatures.signedAt)))
        .returning({ id: schema.letterSignatures.id })
        .then((r) => { if (!r.length) throw new Error("Slot baru saja ditandatangani."); });

      revalidatePath(`/app/${slug}/letters`);
      return { success: true, signingToken, signatureId: existing.id };
    }

    // Insert slot baru
    const [inserted] = await tenantDb
      .insert(schema.letterSignatures)
      .values({
        letterId,
        officerId,
        role,
        slotOrder,
        slotSection,
        signingToken,
        signingTokenExpiresAt,
        // signedAt + verificationHash tetap null — officer belum TTD
      })
      .returning({ id: schema.letterSignatures.id });

    revalidatePath(`/app/${slug}/letters`);
    return { success: true, signingToken, signatureId: inserted.id };
  } catch (err) {
    console.error("[assignSignerSlotAction]", err);
    return { success: false, error: "Gagal menyimpan slot penandatangan." };
  }
}

// ─── Sync Signature Slots ─────────────────────────────────────────────────────
// Dipanggil saat simpan surat (draft/kirim) dari edit/new page.
// desired = state combobox di form. Reconcile dengan DB:
//   - slot baru (officerId ada, id kosong) → INSERT
//   - slot berubah (id ada, bukan TTD) → UPDATE
//   - slot kosong (officerId null) → DELETE jika ada di DB dan belum TTD

export type SlotInput = {
  id:          string | null;   // null = belum ada di DB
  order:       number;
  section:     "main" | "witnesses";
  officerId:   string | null;   // null = kosong / dihapus
  role:        "signer" | "approver" | "witness";
  signedAt?:   Date | null;     // hanya untuk display di form mode (tidak dikirim ke DB)
};

// Kirim notifikasi WA "diminta tanda tangan" ke satu officer — dipakai KEDUA jalur yang bisa
// menerbitkan signing token baru: syncSignatureSlotsAction (batch, saat admin simpan surat)
// dan generateSigningTokenAction (single, tombol "Buat Link TTD" untuk slot lama/edge case).
// Sebelum fix ini (2026-07-24, lihat docs/arsitektur-modul-surat.md § 4 Bug #1),
// generateSigningTokenAction tidak pernah memanggil ini sama sekali — admin harus salin+kirim
// link manual. Fire-and-forget (void notifyWa) — gagal kirim WA tidak boleh menggagalkan
// penerbitan token itu sendiri.
async function notifyOfficerSignRequest(
  tenantClient: ReturnType<typeof createTenantDb>,
  slug:         string,
  letterId:     string,
  officerId:    string,
  token:        string,
): Promise<void> {
  const { db: tenantDb, schema } = tenantClient;

  const [officer] = await tenantDb
    .select({ memberId: schema.officers.memberId })
    .from(schema.officers)
    .where(eq(schema.officers.id, officerId))
    .limit(1);
  if (!officer) return;

  const [member] = await db
    .select({ name: members.name, contactId: members.contactId })
    .from(members)
    .where(eq(members.id, officer.memberId))
    .limit(1);
  if (!member) return;

  let phone: string | null = null;
  let email: string | null = null;
  if (member.contactId) {
    const [contact] = await db
      .select({ phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email })
      .from(contacts)
      .where(eq(contacts.id, member.contactId))
      .limit(1);
    phone = contact?.whatsapp || contact?.phone || null;
    email = contact?.email || null;
  }
  if (!phone && !email) return;

  const [letterRow] = await tenantDb
    .select({ subject: schema.letters.subject, letterNumber: schema.letters.letterNumber })
    .from(schema.letters)
    .where(eq(schema.letters.id, letterId))
    .limit(1);

  const signUrl = await waAppUrl(slug, `/sign/${token}`);
  void notifyWa({
    slug, tenantDb: tenantClient, event: "letter_sign_request",
    phone,
    email,
    vars: {
      name:          member.name,
      letterSubject: letterRow?.subject ?? "-",
      letterNumber:  letterRow?.letterNumber ?? "-",
      signUrl,
    },
  });
}

export async function syncSignatureSlotsAction(
  slug:     string,
  letterId: string,
  desired:  SlotInput[],
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Tidak punya izin mengatur penandatangan." };
  }

  if (desired.length > 20) return { success: false, error: "Terlalu banyak slot tanda tangan." };

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  if (await isArchiveLetter(slug, letterId)) return { success: false, error: ARCHIVE_DENIED };

  try {
    // Ambil semua slot existing (termasuk signed) — butuh officerId + signingToken untuk perbandingan
    const existing = await tenantDb
      .select({
        id:           schema.letterSignatures.id,
        slotOrder:    schema.letterSignatures.slotOrder,
        slotSection:  schema.letterSignatures.slotSection,
        officerId:    schema.letterSignatures.officerId,
        signingToken: schema.letterSignatures.signingToken,
        signedAt:     schema.letterSignatures.signedAt,
      })
      .from(schema.letterSignatures)
      .where(eq(schema.letterSignatures.letterId, letterId));

    const newToken = () => ({
      signingToken:          randomUUID(),
      signingTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    // Kumpulkan slot yang dapat token BARU (insert baru / officer berubah / token hilang)
    // untuk dikirimi notifikasi WA setelah semua slot diproses.
    const toNotify: Array<{ officerId: string; token: string }> = [];

    for (const slot of desired) {
      const existingSlot = existing.find(
        (e) => e.slotOrder === slot.order && e.slotSection === slot.section
      );

      if (!slot.officerId) {
        // Hapus slot jika ada di DB dan belum TTD
        if (existingSlot && !existingSlot.signedAt) {
          await tenantDb
            .delete(schema.letterSignatures)
            .where(and(eq(schema.letterSignatures.id, existingSlot.id), isNull(schema.letterSignatures.signedAt)));
        }
        continue;
      }

      if (existingSlot) {
        // Sudah TTD → skip, jangan ubah apapun termasuk token
        if (existingSlot.signedAt) continue;

        // Officer berubah → generate token baru (link lama tidak valid karena orangnya ganti)
        // Officer sama   → pertahankan token lama agar link yang sudah dikirim tetap berlaku
        const officerChanged = existingSlot.officerId !== slot.officerId;
        const tokenMissing   = !existingSlot.signingToken;
        const needsNewToken  = officerChanged || tokenMissing;

        const newTok = needsNewToken ? newToken() : null;
        // Syarat signedAt ikut di UPDATE: TTD yang masuk di sela-sela tidak boleh dialihkan
        const changed = await tenantDb
          .update(schema.letterSignatures)
          .set({
            officerId: slot.officerId,
            role:      slot.role,
            ...(newTok ?? {}),
          })
          .where(and(eq(schema.letterSignatures.id, existingSlot.id), isNull(schema.letterSignatures.signedAt)))
          .returning({ id: schema.letterSignatures.id });

        if (newTok && changed.length) {
          toNotify.push({ officerId: slot.officerId, token: newTok.signingToken });
        }
      } else {
        // Insert baru — selalu generate token
        const tokenFields = newToken();
        await tenantDb
          .insert(schema.letterSignatures)
          .values({
            letterId,
            officerId:   slot.officerId,
            role:        slot.role,
            slotOrder:   slot.order,
            slotSection: slot.section,
            ...tokenFields,
          });

        toNotify.push({ officerId: slot.officerId, token: tokenFields.signingToken });
      }
    }

    // Hapus slot DB yang tidak ada di desired (dan belum TTD)
    const desiredKeys = new Set(desired.map((d) => `${d.section}-${d.order}`));
    for (const e of existing) {
      if (!e.signedAt && !desiredKeys.has(`${e.slotSection}-${e.slotOrder}`)) {
        await tenantDb
          .delete(schema.letterSignatures)
          .where(and(eq(schema.letterSignatures.id, e.id), isNull(schema.letterSignatures.signedAt)));
      }
    }

    // Notifikasi WA ke officer yang dapat link TTD baru — reuse helper bersama, sama yang
    // dipakai generateSigningTokenAction (lihat komentar di atas definisinya).
    for (const n of toNotify) {
      void notifyOfficerSignRequest(tenantClient, slug, letterId, n.officerId, n.token);
    }

    revalidatePath(`/app/${slug}/letters`);
    return { success: true };
  } catch (err) {
    console.error("[syncSignatureSlotsAction]", err);
    return { success: false, error: "Gagal menyimpan penandatangan." };
  }
}

// ─── Generate Signing Token On-Demand ────────────────────────────────────────
// Untuk slot lama yang belum punya signingToken (edge case) — admin/owner only

export async function generateSigningTokenAction(
  slug: string,
  signatureId: string,
): Promise<{ success: true; token: string } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Tidak punya izin." };
  }

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  try {
    const [sig] = await tenantDb
      .select({
        id:           schema.letterSignatures.id,
        letterId:     schema.letterSignatures.letterId,
        officerId:    schema.letterSignatures.officerId,
        signingToken: schema.letterSignatures.signingToken,
        signedAt:     schema.letterSignatures.signedAt,
      })
      .from(schema.letterSignatures)
      .where(eq(schema.letterSignatures.id, signatureId))
      .limit(1);

    if (!sig) return { success: false, error: "Slot tidak ditemukan." };
    // Kalau sudah ada token kembalikan saja (signed maupun belum)
    if (sig.signingToken) return { success: true, token: sig.signingToken };

    // Tidak ada token (slot lama / token pernah di-null) → generate baru
    // Untuk slot yang sudah TTD: token tetap valid agar link menampilkan "sudah ditandatangani"
    const token = randomUUID();
    const expiresAt = sig.signedAt
      ? null  // slot sudah TTD — token tidak perlu expiry
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await tenantDb
      .update(schema.letterSignatures)
      .set({
        signingToken:          token,
        signingTokenExpiresAt: expiresAt,
      })
      .where(eq(schema.letterSignatures.id, signatureId));

    // Notifikasi WA — HANYA untuk slot yang belum TTD (recovery link "diminta tanda tangan"
    // tidak relevan untuk slot yang sudah selesai, token-nya cuma dipulihkan agar link lama
    // tetap menampilkan status "sudah ditandatangani"). Lihat komentar di
    // notifyOfficerSignRequest untuk konteks kenapa jalur ini butuh notifikasi juga
    // (docs/arsitektur-modul-surat.md § 4 Bug #1).
    if (!sig.signedAt) {
      void notifyOfficerSignRequest(tenantClient, slug, sig.letterId, sig.officerId, token);
    }

    revalidatePath(`/app/${slug}/letters`);
    return { success: true, token };
  } catch (err) {
    console.error("[generateSigningTokenAction]", err);
    return { success: false, error: "Gagal membuat link TTD." };
  }
}

// ─── Sign by Token (halaman publik) ──────────────────────────────────────────
// Dipanggil dari SigningPageClient — membutuhkan login front-end
// Validasi: session ada + identitas cocok + canSign = true + token valid + belum TTD

export async function signByTokenAction(
  slug: string,
  token: string,
  contentHash: string,   // sidik isi yang ditampilkan saat penandatangan membaca
): Promise<
  | { success: true; verificationHash: string }
  | { success: false; error: string }
> {
  // Verifikasi session
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { success: false, error: "Anda harus login terlebih dahulu." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    // Cari slot by token
    const [sig] = await tenantDb
      .select()
      .from(schema.letterSignatures)
      .where(eq(schema.letterSignatures.signingToken, token))
      .limit(1);

    if (!sig) return { success: false, error: "Link tanda tangan tidak valid." };
    if (sig.signedAt) return { success: false, error: "Surat ini sudah ditandatangani sebelumnya." };
    if (sig.signingTokenExpiresAt && sig.signingTokenExpiresAt < new Date()) {
      return { success: false, error: "Link tanda tangan sudah kadaluarsa." };
    }

    // Verifikasi officer.canSign + identitas penandatangan
    const [officer] = await tenantDb
      .select({ memberId: schema.officers.memberId, canSign: schema.officers.canSign, isActive: schema.officers.isActive })
      .from(schema.officers)
      .where(and(eq(schema.officers.id, sig.officerId), currentOfficer(createTenantDb(slug))))
      .limit(1);

    if (!officer?.canSign || !officer.isActive) {
      return { success: false, error: "Anda tidak memiliki otoritas menandatangi surat ini." };
    }

    const [memberRow] = await db
      .select({ betterAuthUserId: members.betterAuthUserId })
      .from(members)
      .where(eq(members.id, officer.memberId))
      .limit(1);

    if (!memberRow?.betterAuthUserId || memberRow.betterAuthUserId !== session.user.id) {
      return { success: false, error: "Anda tidak memiliki otoritas menandatangi surat ini." };
    }

    const now              = new Date();
    const verificationHash = createHash("sha256")
      .update(`${sig.letterId}:${sig.officerId}:${now.toISOString()}`)
      .digest("hex");

    const outcome = await tenantDb.transaction(async (tx) => {
      // Kunci surat: isi tidak bisa berubah di antara pemeriksaan dan tanda tangan
      const [letter] = await tx.select().from(schema.letters)
        .where(eq(schema.letters.id, sig.letterId)).for("update");
      if (!letter || letterContentHash(letter) !== contentHash) return "changed" as const;
      const updated = await tx
        .update(schema.letterSignatures)
        .set({
          signedAt:         now,
          verificationHash,
          // signingToken TIDAK di-null — agar link masih bisa diakses untuk lihat konfirmasi TTD
        })
        .where(and(
          eq(schema.letterSignatures.id, sig.id),
          eq(schema.letterSignatures.signingToken, token),
          isNull(schema.letterSignatures.signedAt),
        ))
        .returning({ id: schema.letterSignatures.id });
      return updated.length ? "ok" as const : "gone" as const;
    });
    if (outcome === "changed") {
      return { success: false, error: "Isi surat berubah sejak halaman ini dibuka. Muat ulang dan baca kembali sebelum menandatangani." };
    }
    if (outcome === "gone") return { success: false, error: "Link tanda tangan sudah tidak berlaku. Muat ulang halaman." };
    await dropLetterPdf({ db: tenantDb, schema }, slug, sig.letterId);
    // PDF salinan per penerima dibuat ulang supaya ikut memuat tanda tangan ini
    const copies = await tenantDb.select({ id: schema.letters.id }).from(schema.letters).where(eq(schema.letters.bulkParentId, sig.letterId));
    for (const c of copies) await dropLetterPdf({ db: tenantDb, schema }, slug, c.id);
    await logLetter({ db: tenantDb, schema }, sig.letterId, session.user.name ?? "Pengurus", "Ditandatangani");

    revalidatePath(`/app/${slug}/letters`);
    return { success: true, verificationHash };
  } catch (err) {
    console.error("[signByTokenAction]", err);
    return { success: false, error: "Gagal menyimpan tanda tangan." };
  }
}

// ─── Mail Merge Bulk ──────────────────────────────────────────────────────────

// Data satu penerima — dari public.members ATAU letter_contacts
export type BulkRecipient = {
  type:     "member" | "contact";
  id:       string;          // member.id atau letter_contact.id
  name:     string;
  title?:        string | null;
  organization?: string | null;
  phone?:   string | null;
  email?:   string | null;
  address?: string | null;
  number?:  string | null;   // member_number — hanya untuk type="member"
  nik?:     string | null;   // NIK — hanya untuk type="member"
};

// Buat salinan surat untuk setiap penerima
// Nomor salinan, dipilih tiap kali menambah penerima: "same" = nomor induk, "new" = urutan surat berikutnya
export async function createBulkLettersAction(
  slug: string,
  parentId: string,
  recipients: BulkRecipient[],
  numbering: "same" | "new" = "same",
): Promise<{ success: true; count: number; childIds: string[] } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };

  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Hanya admin yang bisa membuat surat massal." };
  }

  // Data penerima dari klien: paksa jadi teks satu baris dan dibatasi — ia tercetak di surat bertanda tangan
  const line = (v: unknown, max = 150) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u2028\u2029]+/g, " ").trim().slice(0, max) : "");
  if (!Array.isArray(recipients)) return { success: false, error: "Data penerima tidak valid." };
  recipients = recipients.map((r) => ({
    type: r.type === "member" ? "member" as const : "contact" as const, id: line(r.id, 40),
    name: line(r.name), title: line(r.title), organization: line(r.organization), phone: line(r.phone, 30),
    email: line(r.email), address: line(r.address, 300), number: line(r.number, 40), nik: line(r.nik, 200),
  })).filter((r) => r.name && r.id);


  if (recipients.length === 0) {
    return { success: false, error: "Pilih minimal satu penerima." };
  }

  if (recipients.length > 500) {
    return { success: false, error: "Maksimal 500 penerima sekaligus." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);
  // Penerima harus benar milik tenant ini, dan namanya diambil dari data — id dari klien tidak dipercaya
  const memberNames = await tenantMemberNames(slug, recipients.filter((r) => r.type === "member").map((r) => r.id));
  const contactIds = recipients.filter((r) => r.type === "contact" && isUuid(r.id)).map((r) => r.id);
  const contactNames = new Map(contactIds.length
    ? (await tenantDb.select({ id: schema.letterContacts.id, name: schema.letterContacts.name }).from(schema.letterContacts)
        .where(inArray(schema.letterContacts.id, contactIds))).map((c) => [c.id, c.name])
    : []);
  recipients = recipients.flatMap((r) => {
    const name = (r.type === "member" ? memberNames : contactNames).get(r.id);
    return name ? [{ ...r, name }] : [];
  });
  if (!recipients.length) return { success: false, error: "Penerima tidak ditemukan di organisasi ini." };

  try {
    // Fetch user di tenant schema untuk createdBy
    const [tenantUser] = await tenantDb
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, access.userId))
      .limit(1);

    if (!tenantUser) return { success: false, error: "User tidak ditemukan di tenant." };

    // Fetch parent letter
    const [parent] = await tenantDb
      .select()
      .from(schema.letters)
      .where(eq(schema.letters.id, parentId))
      .limit(1);

    if (!parent)                    return { success: false, error: "Surat induk tidak ditemukan." };
    if (parent.type !== "outgoing") return { success: false, error: "Hanya surat keluar yang bisa di-bulk." };
    if (parent.isArchive)           return { success: false, error: ARCHIVE_DENIED };

    // Nomor baru mengikuti jenis surat dan pengeluar surat induk
    let typeCode: string | null = null, issuerCode: string | null = null;
    if (numbering === "new") {
      const [type] = parent.typeId ? await tenantDb.select({ code: schema.letterTypes.code }).from(schema.letterTypes)
        .where(eq(schema.letterTypes.id, parent.typeId)).limit(1) : [];
      if (!type) return { success: false, error: "Pilih jenis surat di surat induk dulu, supaya nomor baru bisa dibuat." };
      typeCode = type.code;
      if (parent.issuerOfficerId) {
        const [division] = await tenantDb.select({ code: schema.divisions.code }).from(schema.officers)
          .innerJoin(schema.divisions, eq(schema.officers.divisionId, schema.divisions.id))
          .where(eq(schema.officers.id, parent.issuerOfficerId)).limit(1);
        issuerCode = division?.code ?? null;
      }
    }

    /** Nomor urut berikutnya yang belum dipakai surat mana pun (bisa saja pernah diketik manual). */
    const nextFreeNumber = async () => {
      for (let attempt = 0; attempt < 50; attempt++) {
        const res = await getNextLetterNumberAction(slug, "outgoing", { typeCode, issuerCode, letterDate: parent.letterDate });
        if (!res.success) throw new Error(res.error);
        const [used] = await tenantDb.select({ id: schema.letters.id }).from(schema.letters)
          .where(eq(schema.letters.letterNumber, res.number)).limit(1);
        if (!used) return res.number;
      }
      throw new Error("Tidak menemukan nomor surat yang kosong.");
    };

    // Nomor disiapkan SEBELUM transaksi: penomoran memakai koneksi lain dari pool yang sama
    const invitedRefs = async (exec: typeof tenantDb) => new Set((await exec.select({ mergeFields: schema.letters.mergeFields })
      .from(schema.letters).where(eq(schema.letters.bulkParentId, parentId)))
      .map((x) => (x.mergeFields as Record<string, string> | null)?.["recipient.ref"]).filter(Boolean));
    const numbers: string[] = [];
    if (numbering === "new") {
      const already = await invitedRefs(tenantDb);
      for (const r of recipients) if (!already.has(`${r.type}:${r.id}`)) numbers.push(await nextFreeNumber());
    }

    const childIds: string[] = [];

    await tenantDb.transaction(async (tx) => {
      // Kunci induk: dua gelombang bersamaan tidak boleh mengambil nomor yang sama
      await tx.select({ id: schema.letters.id }).from(schema.letters).where(eq(schema.letters.id, parentId)).for("update");
      // Penerima yang sudah punya salinan dilewati, supaya daftar bisa ditambah berkali-kali
      const invited = await invitedRefs(tx as unknown as typeof tenantDb);
      const fresh = recipients.filter((r) => !invited.has(`${r.type}:${r.id}`));

    // Insert satu per satu — sequential agar nomor urut konsisten
    for (let i = 0; i < fresh.length; i++) {
      const r = fresh[i]!;
      const childNumber = numbering === "new" ? numbers[i] : parent.letterNumber;
      if (childNumber === undefined) throw new Error("Daftar penerima berubah. Coba lagi.");

      // Merge fields untuk penerima ini — di-snapshot saat generate
      const mergeFields: Record<string, string> = {
        "recipient.ref":     `${r.type}:${r.id}`,
        "recipient.numbering": numbering,
        "recipient.name":    r.name,
        "recipient.title":        r.title        ?? "",
        "recipient.organization": r.organization ?? "",
        "recipient.phone":   r.phone    ?? "",
        "recipient.email":   r.email    ?? "",
        "recipient.address": r.address  ?? "",
        "recipient.number":  r.number   ?? "",
        "recipient.nik":     encryptPii(r.nik) ?? "",
      };

      const [child] = await tx
        .insert(schema.letters)
        .values({
          type:         "outgoing",
          typeId:       parent.typeId       ?? null,
          templateId:   parent.templateId   ?? null,
          subject:      parent.subject,
          body:         parent.body         ?? null,
          mergeFields: withVariables(mergeFields, parent.mergeFields),
          attachmentLabel: parent.attachmentLabel,
          signatureLayout:   parent.signatureLayout,
          signatureShowDate: parent.signatureShowDate,
          sender:       parent.sender,
          recipient:    r.name,
          letterDate:   parent.letterDate,
          letterNumber: childNumber,
          status:       "draft",
          paperSize:    parent.paperSize    ?? "A4",
          isBulk:       false,
          bulkParentId: parentId,
          createdBy:    tenantUser.id,
        })
        .returning({ id: schema.letters.id });

      childIds.push(child.id);
    }

    // Tandai parent sebagai surat bulk
    await tx
      .update(schema.letters)
      .set({ isBulk: true, updatedAt: new Date() })
      .where(eq(schema.letters.id, parentId));
    });

    revalidatePath(`/app/${slug}/letters/keluar/${parentId}`);
    revalidatePath(`/app/${slug}/letters/keluar`);

    return { success: true, count: childIds.length, childIds };
  } catch (err) {
    console.error("[createBulkLettersAction]", err);
    return { success: false, error: "Gagal membuat surat massal." };
  }
}

// ─── Letter Config (kop surat + format nomor) ────────────────────────────────

export type LetterConfig = {
  header_image_url: string | null;   // URL gambar kop surat dari media library
  footer_image_url: string | null;   // URL gambar footer dari media library
  header_gap?:      number;          // mm, jarak kop ke isi
  footer_gap?:      number;          // mm, jarak isi ke footer
  paper_size:       "A4" | "F4" | "Letter";
  doc_heading_font: string;         // "" = ikuti brand
  doc_body_font:    string;
  margin_top:      number;
  margin_right:    number;
  margin_bottom:   number;
  margin_left:     number;
  number_format:   string;
  org_code:        string;
  number_padding:  number;
  // Format tanggal default (berlaku jika jenis surat tidak set dateFormat-nya)
  date_format:     "masehi" | "masehi_hijri";
  // Penyesuaian kalender Hijriah vs kalkulasi internasional: -1, 0, atau +1 hari
  hijri_offset:    number;
  // Kota yang tampil di tanggal surat (mis. "Yogyakarta, 16 April 2026")
  // Jika null/kosong → fallback ke kota dari settings kontak
  letter_city:     string | null;
};

export async function saveLetterConfigAction(
  slug: string,
  config: LetterConfig
): Promise<{ success: true } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Hanya admin yang bisa mengubah pengaturan surat." };
  }

  const tenantClient = createTenantDb(slug);

  try {
    await freezeSignedFonts(slug);
    const choice = documentFontChoice(config as unknown as Record<string, unknown>);
    await upsertSetting(tenantClient, "letter_config", "general", {
      ...config,
      paper_size:       ["A4", "F4", "Letter"].includes(config.paper_size) ? config.paper_size : "A4",
      doc_heading_font: choice.heading,
      doc_body_font:    choice.body,
      margin_top:       safeMargin(config.margin_top, 20),
      margin_right:     safeMargin(config.margin_right, 20),
      margin_bottom:    safeMargin(config.margin_bottom, 20),
      margin_left:      safeMargin(config.margin_left, 25),
      header_gap:       safeMargin(config.header_gap, 6),
      footer_gap:       safeMargin(config.footer_gap, 6),
      header_image_url: safeImageUrl(config.header_image_url),
      footer_image_url: safeImageUrl(config.footer_image_url),
      letter_city:      config.letter_city?.trim().slice(0, 60) || null,
    });
    revalidatePath(`/app/${slug}/letters/pengaturan`);
    return { success: true };
  } catch (err) {
    console.error("[saveLetterConfigAction]", err);
    return { success: false, error: "Gagal menyimpan pengaturan surat." };
  }
}

// Tandai semua salinan surat menjadi "Terkirim" sekaligus
export async function markAllChildrenSentAction(
  slug: string,
  parentId: string
): Promise<{ success: true; count: number } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };

  if (!canEdit(access.tenantUser, "surat")) {
    return { success: false, error: "Hanya admin yang bisa mengubah status massal." };
  }

  const { db: tenantDb, schema } = createTenantDb(slug);

  try {
    const result = await tenantDb
      .update(schema.letters)
      .set({ status: "sent", updatedAt: new Date() })
      .where(
        and(
          eq(schema.letters.bulkParentId, parentId),
          sql`${schema.letters.status} != 'sent'`
        )
      )
      .returning({ id: schema.letters.id });

    revalidatePath(`/app/${slug}/letters/keluar/${parentId}`);
    revalidatePath(`/app/${slug}/letters/keluar`);

    return { success: true, count: result.length };
  } catch (err) {
    console.error("[markAllChildrenSentAction]", err);
    return { success: false, error: "Gagal update status surat salinan." };
  }
}

// ─── Kirim email ke tiap salinan surat massal ────────────────────────────────
// Massal hanya lewat email (keputusan user): isi surat dikirim langsung, tanpa tautan.

export async function emailBulkCopiesAction(
  slug: string, parentId: string,
): Promise<{ success: true; sent: number; failed: number; noEmail: number; remaining: number } | { success: false; error: string }> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "surat")) return { success: false, error: "Akses ditolak." };

  const tenantClient = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;
  const copies = await tenantDb.select().from(schema.letters)
    .where(and(eq(schema.letters.bulkParentId, parentId), eq(schema.letters.status, "draft")))
    .orderBy(schema.letters.updatedAt);   // yang baru gagal pindah ke belakang antrean

  if (!checkRateLimit(`email-massal:${slug}`, 10, 60 * 60_000).allowed) {
    return { success: false, error: "Batas email massal tercapai. Coba lagi satu jam lagi." };
  }
  const BATCH = 50;
  let sent = 0, failed = 0, noEmail = 0, processed = 0;
  for (const c of copies) {
    if (processed >= BATCH) break;
    const data = await recipientData(slug, { db: tenantDb, schema }, c);
    if (!data.email) { noEmail++; continue; }
    processed++;
    const general = await getSettings(tenantClient, "general");
    const contact = await getSettings(tenantClient, "contact");
    const ctx = buildMergeContext({
      orgName: (general["site_name"] as string | undefined) ?? access.tenant.name,
      orgAddress: (contact.contact_address as { detail?: string } | undefined)?.detail ?? "",
      orgPhone: (contact.contact_phone as string | undefined) ?? "",
      orgEmail: (contact.contact_email as string | undefined) ?? "",
      letterNumber: c.letterNumber ?? "", letterDate: c.letterDate, subject: c.subject, sender: c.sender,
      recipient: c.recipient,
      signers: await assignedSigners({ db: tenantDb, schema }, await signatureSourceId(tenantDb, schema, c.id)), recipientData: { ...data, name: c.recipient, nik: "" },
    });
    const html = `<p><strong>${escapeText(c.subject)}</strong><br>${escapeText(c.letterNumber ?? "")} · ${escapeText(c.letterDate)}</p>`
      + replaceMark(replaceMark(renderBody(resolveMergeFields(c.body ?? "", ctx)), RECIPIENT_MARK, ""), OFFICER_MARK, "");
    // Klaim dulu: dua klik bersamaan tidak boleh mengirim dua kali
    const claimed = await tenantDb.update(schema.letters).set({ status: "sent", updatedAt: new Date() })
      .where(and(eq(schema.letters.id, c.id), eq(schema.letters.status, "draft"))).returning({ id: schema.letters.id });
    if (!claimed.length) continue;
    const res = await sendMailForTenant(tenantClient, { to: data.email, subject: c.subject, html }).catch(() => ({ ok: false }));
    if (!res.ok) {
      failed++;
      await tenantDb.update(schema.letters).set({ status: "draft", updatedAt: new Date() }).where(eq(schema.letters.id, c.id));
      continue;
    }
    sent++;
  }
  await logLetter(tenantClient, parentId, await actorName(access), "Email massal dikirim", `${sent} terkirim, ${failed} gagal`);
  revalidatePath(`/app/${slug}/letters/keluar/${parentId}`);
  return { success: true, sent, failed, noEmail, remaining: Math.max(0, copies.length - sent - failed - noEmail) };
}

function escapeText(v: string) {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ─── Pengaturan halaman untuk editor surat (sumber yang sama dengan PDF) ──────

export async function getLetterPageSettingsAction(slug: string) {
  const access = await getTenantAccess(slug);
  if (!access || !(canWrite(access.tenantUser, "surat") || getPermission(access.tenantUser, "surat") === "read")) return null;

  const tenantClient = createTenantDb(slug);
  const [general, display, contact, types] = await Promise.all([
    getSettings(tenantClient, "general"),
    getSettings(tenantClient, "display"),
    getSettings(tenantClient, "contact"),
    tenantClient.db.select().from(tenantClient.schema.letterTypes),
  ]);
  const c = (general["letter_config"] ?? {}) as Partial<LetterConfig>;
  const address = contact.contact_address as { regencyId?: number } | undefined;
  let city = c.letter_city?.trim() ?? "";
  if (!city && address?.regencyId) {
    const [r] = await db.select({ name: refRegencies.name }).from(refRegencies).where(eq(refRegencies.id, address.regencyId)).limit(1);
    city = r?.name.replace(/^(Kota|Kabupaten)\s+/i, "").trim() ?? "";
  }

  return {
    paper: (["A4", "F4", "Letter"].includes(c.paper_size ?? "") ? c.paper_size : null) as "A4" | "F4" | "Letter" | null,
    fonts: documentFonts(general, display),
    margins: {
      top: safeMargin(c.margin_top, 20), right: safeMargin(c.margin_right, 20),
      bottom: safeMargin(c.margin_bottom, 20), left: safeMargin(c.margin_left, 25),
    },
    headerUrl: safeImageUrl(c.header_image_url), footerUrl: safeImageUrl(c.footer_image_url),
    headerGap: safeMargin(c.header_gap, 6), footerGap: safeMargin(c.footer_gap, 6),
    orgName: (general["site_name"] as string | undefined) ?? access.tenant.name,
    orgAddress: (contact.contact_address as { detail?: string } | undefined)?.detail ?? "",
    orgPhone: (contact.contact_phone as string | undefined) ?? "",
    orgEmail: (contact.contact_email as string | undefined) ?? "",
    orgCity: city,
    dateFormat: c.date_format ?? "masehi",
    hijriOffset: Number(c.hijri_offset ?? 0),
    types: types.map((t) => ({ id: t.id, name: t.name, identitasLayout: t.identitasLayout, showLampiran: t.showLampiran, dateFormat: t.dateFormat })),
  };
}
