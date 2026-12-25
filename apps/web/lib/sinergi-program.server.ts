import "server-only";

// Program Sinergi (docs/rencana-program-sinergi.md). SEMUA aturan ada di sini — admin, akun anggota,
// dan halaman publik memanggil fungsi yang sama. Pemanggil wajib sudah memeriksa sesi/izin.

import { and, asc, count, desc, eq, gte, ilike, inArray, lt, ne, sql } from "drizzle-orm";
import {
  db, members, contacts, addresses, memberBusinesses, refRegencies, tenantMemberships, createTenantDb,
  sinergiPrograms as P, sinergiProgramCategories as C, sinergiProgramListings as L,
  sinergiProgramInquiries as Q, sinergiProgramClicks as K, getSetting,
} from "@jalajogja/db";
import { tenantMembershipConditions, isTenantMember } from "@/lib/tenant-membership.server";
import { publishSourceAnnouncement, removeSourceAnnouncement } from "@/lib/announcements.server";
import { generateSlug } from "@/lib/seo";
import { isReservedPostSlug } from "@/lib/reserved-post-slugs";
import { normalizePhone, toWaDigits } from "@/lib/phone";
import { sendPlatformMail } from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";
import { publicUrl } from "@/lib/minio";

export type ProgramTenant = { id: string; slug: string; tenantType: string | null; name?: string };
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export const SOURCE = "program_sinergi";
// Email program berbagi kuota platform dengan reset password & tagihan SEMUA tenant — sengaja kecil
const MAIL_PER_RECIPIENT_DAY = 2, MAIL_PER_INQUIRY = 5, MAIL_PER_TENANT_DAY = 20, MAIL_ALL_DAY = 40, MAIL_ORG_TENANT_DAY = 6;
// Batas simpan kebutuhan (di database, tidak hilang saat restart dan tidak bergantung IP)
const INQUIRY_PROGRAM_HOUR = 10, INQUIRY_PROGRAM_DAY = 50, INQUIRY_TENANT_DAY = 100, INQUIRY_NUMBER_DAY = 3;
const HOUR = 3_600_000, DAY = 86_400_000;
const mailSlot = (tenantId: string) => checkRateLimit(`program-mail:${tenantId}`, MAIL_PER_TENANT_DAY, DAY).allowed
  && checkRateLimit("program-mail", MAIL_ALL_DAY, DAY).allowed;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v : "").replaceAll("\0", "").trim().slice(0, max);
const SIX_MONTHS = 183 * 86_400_000;

// ─── Program ─────────────────────────────────────────────────────────────────

export type ProgramInput = {
  title: string; slug: string; excerpt: string; content: string | null; coverId: string | null;
  status: "draft" | "published" | "archived";
  categories: { id?: string; name: string }[];
};

async function slugTaken(tenant: ProgramTenant, slug: string, programId: string | null) {
  const [own] = await db.select({ id: P.id }).from(P)
    .where(and(eq(P.tenantId, tenant.id), eq(P.slug, slug), programId ? ne(P.id, programId) : undefined)).limit(1);
  if (own) return "program lain";
  const { db: tdb, schema } = createTenantDb(tenant.slug);
  const [[page], [post]] = await Promise.all([
    tdb.select({ id: schema.pages.id }).from(schema.pages).where(eq(schema.pages.slug, slug)).limit(1),
    tdb.select({ id: schema.posts.id }).from(schema.posts).where(eq(schema.posts.slug, slug)).limit(1),
  ]);
  return page ? "halaman website" : post ? "tulisan website" : null;
}

export async function saveProgram(tenant: ProgramTenant, id: string | null, input: ProgramInput): Promise<Result<{ id: string }>> {
  const title = text(input.title, 150);
  if (!title) return { ok: false, error: "Nama program wajib diisi." };
  if (!["draft", "published", "archived"].includes(input.status)) return { ok: false, error: "Status tidak valid." };
  const content = typeof input.content === "string" ? input.content : null;
  if (content && content.length > 500_000) return { ok: false, error: "Deskripsi terlalu panjang." };

  const slug = generateSlug(text(input.slug, 80) || title).slice(0, 80).replace(/^-|-$/g, "");
  if (slug.length < 3) return { ok: false, error: "Alamat program minimal 3 huruf." };
  if (isReservedPostSlug(slug)) return { ok: false, error: `Alamat "${slug}" dipakai sistem, pilih yang lain.` };

  const names = (Array.isArray(input.categories) ? input.categories : [])
    .map((c) => ({ id: isUuid(c?.id) ? c.id : undefined, name: text(c?.name, 60) }))
    .filter((c) => c.name);
  if (names.length > 30) return { ok: false, error: "Kategori maksimal 30." };
  if (new Set(names.map((c) => c.name.toLowerCase())).size !== names.length) return { ok: false, error: "Nama kategori tidak boleh kembar." };
  if (input.status === "published" && names.length === 0) return { ok: false, error: "Isi minimal satu kategori sebelum menerbitkan." };

  let existing: { publishedAt: Date | null } | undefined;
  if (id) {
    if (!isUuid(id)) return { ok: false, error: "Program tidak ditemukan." };
    [existing] = await db.select({ publishedAt: P.publishedAt }).from(P).where(and(eq(P.id, id), eq(P.tenantId, tenant.id))).limit(1);
    if (!existing) return { ok: false, error: "Program tidak ditemukan." };
  }
  const taken = await slugTaken(tenant, slug, id);
  if (taken) return { ok: false, error: `Alamat "${slug}" sudah dipakai ${taken}.` };

  let coverId: string | null = null;
  if (isUuid(input.coverId)) {
    const { db: tdb, schema } = createTenantDb(tenant.slug);
    const [m] = await tdb.select({ id: schema.media.id }).from(schema.media).where(eq(schema.media.id, input.coverId)).limit(1);
    coverId = m?.id ?? null;
  }

  // Kategori yang dihapus tidak boleh membawa serta keikutsertaan anggota
  if (id) {
    const old = await db.select({ id: C.id, name: C.name }).from(C).where(eq(C.programId, id));
    const removed = old.filter((o) => !names.some((n) => n.id === o.id));
    if (removed.length) {
      const [used] = await db.select({ name: C.name }).from(L).innerJoin(C, eq(C.id, L.categoryId))
        .where(inArray(L.categoryId, removed.map((r) => r.id))).limit(1);
      if (used) return { ok: false, error: `Kategori "${used.name}" masih ada pesertanya. Pindahkan atau keluarkan dulu.` };
    }
  }

  const values = {
    title, slug, excerpt: text(input.excerpt, 300) || null, content, coverId, status: input.status,
    publishedAt: input.status === "published" ? (existing?.publishedAt ?? new Date()) : null,
    updatedAt: new Date(),
  };

  const programId = await db.transaction(async (tx) => {
    let pid = id;
    if (pid) await tx.update(P).set(values).where(and(eq(P.id, pid), eq(P.tenantId, tenant.id)));
    else {
      const [row] = await tx.insert(P).values({ ...values, tenantId: tenant.id }).returning({ id: P.id });
      pid = row!.id;
    }
    const keep = names.filter((n) => n.id).map((n) => n.id!);
    const old = await tx.select({ id: C.id }).from(C).where(eq(C.programId, pid));
    const drop = old.filter((o) => !keep.includes(o.id)).map((o) => o.id);
    if (drop.length) await tx.delete(C).where(inArray(C.id, drop));
    // Nama sementara dulu supaya menukar nama dua kategori tidak menabrak unique
    for (const k of old.filter((o) => keep.includes(o.id))) await tx.update(C).set({ name: k.id }).where(eq(C.id, k.id));
    for (const [sort, n] of names.entries()) {
      if (n.id && old.some((o) => o.id === n.id)) await tx.update(C).set({ name: n.name, sort }).where(eq(C.id, n.id));
      else await tx.insert(C).values({ programId: pid, name: n.name, sort });
    }
    return pid;
  });

  // Lonceng anggota: terbit → pengumuman; ditarik → hilang
  if (input.status === "published") {
    await publishSourceAnnouncement(tenant.slug, {
      source: SOURCE, sourceId: programId, title: `Program baru: ${title}`, excerpt: values.excerpt, linkPath: `/${slug}`,
    });
  } else await removeSourceAnnouncement(tenant.slug, SOURCE, programId);

  return { ok: true, id: programId };
}

export async function deleteProgram(tenant: ProgramTenant, id: string): Promise<Result> {
  if (!isUuid(id)) return { ok: false, error: "Program tidak ditemukan." };
  const rows = await db.delete(P).where(and(eq(P.id, id), eq(P.tenantId, tenant.id))).returning({ id: P.id });
  if (!rows.length) return { ok: false, error: "Program tidak ditemukan." };
  await removeSourceAnnouncement(tenant.slug, SOURCE, id);
  return { ok: true };
}

export async function getProgramById(tenantId: string, id: string) {
  if (!isUuid(id)) return null;
  const [p] = await db.select().from(P).where(and(eq(P.id, id), eq(P.tenantId, tenantId))).limit(1);
  return p ?? null;
}

export const getCategories = (programId: string) =>
  db.select({ id: C.id, name: C.name }).from(C).where(eq(C.programId, programId)).orderBy(asc(C.sort), asc(C.name));

export const listPrograms = (tenantId: string, publishedOnly = false) =>
  db.select({
    id: P.id, slug: P.slug, title: P.title, excerpt: P.excerpt, status: P.status,
    total: sql<number>`(select count(*)::int from public.sinergi_program_listings l where l.program_id = ${P.id} and l.status = 'approved')`,
    pending: sql<number>`(select count(*)::int from public.sinergi_program_listings l where l.program_id = ${P.id} and l.status = 'pending')`,
  }).from(P)
    .where(and(eq(P.tenantId, tenantId), publishedOnly ? eq(P.status, "published") : undefined))
    .orderBy(desc(P.createdAt));

// ─── Usaha & kelengkapan ─────────────────────────────────────────────────────

const businessFields = {
  id: memberBusinesses.id, memberId: memberBusinesses.memberId, name: memberBusinesses.name, sector: memberBusinesses.sector,
  description: memberBusinesses.description, logoUrl: memberBusinesses.logoUrl, coverUrl: memberBusinesses.coverUrl,
  isActive: memberBusinesses.isActive, whatsapp: contacts.whatsapp, regency: refRegencies.name,
  waPublic: contacts.isWhatsappPublic,
};

function selectBusinesses() {
  return db.select(businessFields).from(memberBusinesses)
    .leftJoin(contacts, eq(contacts.id, memberBusinesses.contactId))
    .leftJoin(addresses, eq(addresses.id, memberBusinesses.addressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId));
}

type BusinessRow = Awaited<ReturnType<typeof selectBusinesses>>[number];

export function missingBusinessData(b: Pick<BusinessRow, "name" | "sector" | "description" | "logoUrl" | "coverUrl" | "whatsapp" | "regency">): string[] {
  return [
    !b.name?.trim() && "nama usaha",
    !b.sector && "bidang usaha",
    !b.description?.trim() && "deskripsi",
    !b.logoUrl && !b.coverUrl && "logo atau foto",
    !b.whatsapp && "nomor WhatsApp",
    !b.regency && "kabupaten/kota",
  ].filter((x): x is string => !!x);
}

export async function businessesOfMember(memberId: string) {
  const rows = await selectBusinesses().where(and(eq(memberBusinesses.memberId, memberId), eq(memberBusinesses.isActive, true)));
  return rows.map((b) => ({ id: b.id, name: b.name, missing: missingBusinessData(b) }));
}

/** Untuk admin: cari anggota aktif tenant ini berdasarkan nama. */
export async function searchTenantMembers(tenant: ProgramTenant, q: string) {
  const term = text(q, 60).replace(/[\\%_]/g, "");
  if (term.length < 2) return [];
  return db.selectDistinct({ id: members.id, name: members.name }).from(tenantMemberships)
    .innerJoin(members, eq(members.id, tenantMemberships.memberId))
    .where(and(...tenantMembershipConditions(tenant.id, tenant.tenantType), ilike(members.name, `%${term}%`)))
    .orderBy(asc(members.name)).limit(15);
}

// ─── Keikutsertaan (satu formulir, dua pengisi) ──────────────────────────────

export type ListingActor = { type: "admin" } | { type: "member"; memberId: string };
export type ListingInput = { programId: string; categoryId: string; businessId: string; offer: string; consent?: boolean };

/** Buat (listingId null) atau ubah. Usaha tidak bisa diganti saat mengubah. */
export async function saveListing(tenant: ProgramTenant, actor: ListingActor, listingId: string | null, input: ListingInput): Promise<Result> {
  const offer = text(input.offer, 300);
  if (offer.length < 10) return { ok: false, error: "Penawaran singkat minimal 10 huruf." };
  if (!isUuid(input.programId) || !isUuid(input.categoryId) || !isUuid(input.businessId)) return { ok: false, error: "Lengkapi program, usaha, dan kategori." };

  const program = await getProgramById(tenant.id, input.programId);
  // Anggota hanya bisa ikut program yang sudah terbit; pengurus boleh menyiapkan saat masih draf
  if (!program || (actor.type === "member" && program.status !== "published")) return { ok: false, error: "Program tidak tersedia." };
  const [category] = await db.select({ id: C.id }).from(C).where(and(eq(C.id, input.categoryId), eq(C.programId, program.id))).limit(1);
  if (!category) return { ok: false, error: "Kategori tidak ditemukan." };

  const [business] = await selectBusinesses().where(eq(memberBusinesses.id, input.businessId)).limit(1);
  if (!business || (actor.type === "member" && business.memberId !== actor.memberId)) return { ok: false, error: "Usaha tidak ditemukan." };
  if (!(await isTenantMember(business.memberId, tenant))) return { ok: false, error: "Pemilik usaha bukan anggota aktif organisasi ini." };

  let existing: typeof L.$inferSelect | undefined;
  if (listingId) {
    if (!isUuid(listingId)) return { ok: false, error: "Data tidak ditemukan." };
    [existing] = await db.select().from(L).where(and(eq(L.id, listingId), eq(L.programId, program.id))).limit(1);
    if (!existing || existing.businessId !== business.id) return { ok: false, error: "Data tidak ditemukan." };
  }
  const changed = !existing || existing.offer !== offer || existing.categoryId !== category.id;
  const missing = missingBusinessData(business);
  if (changed && missing.length) return { ok: false, error: `Lengkapi data usaha dulu: ${missing.join(", ")}.` };

  const [dup] = await db.select({ id: L.id }).from(L)
    .where(and(eq(L.programId, program.id), eq(L.businessId, business.id), eq(L.categoryId, category.id), listingId ? ne(L.id, listingId) : undefined)).limit(1);
  if (dup) return { ok: false, error: "Usaha ini sudah ikut di kategori tersebut." };

  // Persetujuan nomor HANYA bisa diberikan pemiliknya
  const waConsentAt = actor.type === "member" ? (input.consent ? (existing?.waConsentAt ?? new Date()) : null) : (existing?.waConsentAt ?? null);
  if (actor.type === "member" && !existing && !input.consent) return { ok: false, error: "Setujui dulu nomor WhatsApp usaha ditampilkan." };

  // Isi yang diubah anggota menunggu persetujuan lagi; yang diisikan pengurus langsung tampil
  const status = actor.type === "admin" ? "approved" as const : changed ? "pending" as const : existing!.status;
  // approvedAt membatasi kebutuhan pengunjung yang boleh dilihat: pindah kategori = mulai dari nol
  const moved = !!existing && existing.categoryId !== category.id;
  const keptApproval = moved ? null : existing?.approvedAt ?? null;
  // Persetujuan melekat pada NOMOR yang disetujui: nomor diganti → tombol mati sampai disetujui lagi
  const waConsentNumber = actor.type === "member" ? (input.consent ? business.whatsapp : null) : (existing?.waConsentNumber ?? null);
  const values = {
    categoryId: category.id, offer, waConsentAt, waConsentNumber, status,
    approvedAt: status === "approved" ? (keptApproval ?? new Date()) : keptApproval,
    updatedAt: new Date(),
  };

  if (existing) await db.update(L).set(values).where(eq(L.id, existing.id));
  else await db.insert(L).values({ ...values, programId: program.id, businessId: business.id, memberId: business.memberId, filledBy: actor.type });
  return { ok: true };
}

async function ownListing(tenantId: string, listingId: string) {
  if (!isUuid(listingId)) return null;
  const [row] = await db.select({ id: L.id, memberId: L.memberId, status: L.status, approvedAt: L.approvedAt })
    .from(L).innerJoin(P, eq(P.id, L.programId))
    .where(and(eq(L.id, listingId), eq(P.tenantId, tenantId))).limit(1);
  return row ?? null;
}

export async function removeListing(tenant: ProgramTenant, actor: ListingActor, listingId: string): Promise<Result> {
  const row = await ownListing(tenant.id, listingId);
  if (!row || (actor.type === "member" && row.memberId !== actor.memberId)) return { ok: false, error: "Data tidak ditemukan." };
  await db.delete(L).where(eq(L.id, row.id));
  return { ok: true };
}

/** Khusus pengurus: setujui atau sembunyikan. */
export async function moderateListing(tenant: ProgramTenant, listingId: string, status: "approved" | "hidden"): Promise<Result> {
  if (status !== "approved" && status !== "hidden") return { ok: false, error: "Status tidak valid." };
  const row = await ownListing(tenant.id, listingId);
  if (!row) return { ok: false, error: "Data tidak ditemukan." };
  await db.update(L).set({ status, approvedAt: status === "approved" ? (row.approvedAt ?? new Date()) : null, updatedAt: new Date() })
    .where(eq(L.id, row.id));
  return { ok: true };
}

const clickTotal = sql<number>`coalesce((select sum(k.total)::int from public.sinergi_program_clicks k where k.listing_id = ${L.id}), 0)`;

/** Semua peserta satu program (pengurus) atau milik satu anggota. */
export async function listListings(programId: string, memberId?: string) {
  const rows = await db.select({
    id: L.id, categoryId: L.categoryId, businessId: L.businessId, memberId: L.memberId, offer: L.offer, status: L.status,
    filledBy: L.filledBy, consented: sql<boolean>`coalesce(${L.waConsentNumber} = ${contacts.whatsapp}, false)`, category: C.name, business: memberBusinesses.name, member: members.name,
    waPublic: contacts.isWhatsappPublic, clicks: clickTotal,
  }).from(L)
    .innerJoin(C, eq(C.id, L.categoryId))
    .innerJoin(memberBusinesses, eq(memberBusinesses.id, L.businessId))
    .innerJoin(members, eq(members.id, L.memberId))
    .leftJoin(contacts, eq(contacts.id, memberBusinesses.contactId))
    .where(and(eq(L.programId, programId), memberId ? eq(L.memberId, memberId) : undefined))
    .orderBy(sql`${L.status} = 'pending' DESC`, asc(C.sort), asc(memberBusinesses.name));
  return rows.map(({ consented, waPublic, ...r }) => ({ ...r, consent: consented, numberShown: consented || !!waPublic }));
}

// ─── Publik ──────────────────────────────────────────────────────────────────

export async function getPublishedProgram(tenantId: string, slug: string) {
  const [p] = await db.select().from(P)
    .where(and(eq(P.tenantId, tenantId), eq(P.slug, slug), eq(P.status, "published"))).limit(1);
  return p ?? null;
}

export async function programCover(tenantSlug: string, coverId: string | null): Promise<string | null> {
  if (!coverId) return null;
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const [m] = await tdb.select({ path: schema.media.path }).from(schema.media).where(eq(schema.media.id, coverId)).limit(1);
  return m ? publicUrl(tenantSlug, m.path) : null;
}

/** Kondisi "kartu boleh tampil ke publik": disetujui, usaha aktif, pemiliknya masih anggota aktif. */
function publicListing(tenant: ProgramTenant) {
  return and(
    eq(L.status, "approved"),
    eq(memberBusinesses.isActive, true),
    inArray(L.memberId, db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
      .where(and(...tenantMembershipConditions(tenant.id, tenant.tenantType)))),
  );
}

/** Kartu publik. SENGAJA tanpa nomor telepon apa pun — hanya penanda apakah tombol boleh ada. */
export async function publicCards(tenant: ProgramTenant, programId: string) {
  const rows = await db.select({
    id: L.id, categoryId: L.categoryId, offer: L.offer, businessId: memberBusinesses.id, name: memberBusinesses.name,
    logoUrl: memberBusinesses.logoUrl, coverUrl: memberBusinesses.coverUrl, regency: refRegencies.name,
    ownerName: members.name, ownerPhoto: members.photoUrl,
    hasWa: sql<boolean>`coalesce(${contacts.whatsapp} is not null and (${L.waConsentNumber} = ${contacts.whatsapp} or ${contacts.isWhatsappPublic}), false)`,
  }).from(L)
    .innerJoin(memberBusinesses, eq(memberBusinesses.id, L.businessId))
    .innerJoin(members, eq(members.id, L.memberId))
    .leftJoin(contacts, eq(contacts.id, memberBusinesses.contactId))
    .leftJoin(addresses, eq(addresses.id, memberBusinesses.addressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .where(and(eq(L.programId, programId), publicListing(tenant)))
    .orderBy(asc(memberBusinesses.name));
  return rows;
}

export type PublicCard = Awaited<ReturnType<typeof publicCards>>[number];

/** Nomor tujuan tombol WhatsApp, atau null bila tidak diizinkan. Mencatat satu klik bila diminta. */
export async function whatsappTarget(tenant: ProgramTenant, listingId: string, countClick: boolean) {
  if (!isUuid(listingId)) return null;
  const [row] = await db.select({
    whatsapp: contacts.whatsapp, consent: L.waConsentNumber, waPublic: contacts.isWhatsappPublic, program: P.title,
  }).from(L)
    .innerJoin(P, eq(P.id, L.programId))
    .innerJoin(memberBusinesses, eq(memberBusinesses.id, L.businessId))
    .innerJoin(contacts, eq(contacts.id, memberBusinesses.contactId))
    .where(and(eq(L.id, listingId), eq(P.tenantId, tenant.id), eq(P.status, "published"), publicListing(tenant)))
    .limit(1);
  if (!row?.whatsapp || (row.consent !== row.whatsapp && !row.waPublic)) return null;
  if (countClick) {
    await db.insert(K).values({ listingId, day: new Date().toISOString().slice(0, 10), total: 1 })
      .onConflictDoUpdate({ target: [K.listingId, K.day], set: { total: sql`${K.total} + 1` } });
  }
  return { digits: toWaDigits(row.whatsapp), program: row.program };
}

// ─── Sampaikan kebutuhan ─────────────────────────────────────────────────────

export type InquiryInput = { programSlug: string; categoryId: string; name: string; whatsapp: string; message: string };

/** Hapus data pengunjung yang lewat 6 bulan (semua program). Dipanggil cron harian. */
export const purgeOldInquiries = () => db.delete(Q).where(lt(Q.createdAt, new Date(Date.now() - SIX_MONTHS)));

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Domain polos ("bit.ly/x", "situs.com") pun dijadikan tautan oleh aplikasi email — tolak semuanya. */
const hasLink = (s: string) => /https?:|www\.|@|\b[a-z0-9-]+\.(com|net|org|id|co|io|ly|me|gl|xyz|top|site|link|info|biz|app|shop|online|store|click)\b/i.test(s.normalize("NFKC"));

/** `allow` = jatah kirim per pengunjung; baru dipotong setelah isian lolos, supaya salah ketik tidak mengunci. */
export async function createInquiry(tenant: ProgramTenant, input: InquiryInput, allow: () => boolean = () => true): Promise<Result<{ sent: number; hasParticipants: boolean }>> {
  const program = await getPublishedProgram(tenant.id, text(input.programSlug, 80));
  if (!program || !isUuid(input.categoryId)) return { ok: false, error: "Program tidak tersedia." };
  const [category] = await db.select({ id: C.id, name: C.name }).from(C)
    .where(and(eq(C.id, input.categoryId), eq(C.programId, program.id))).limit(1);
  if (!category) return { ok: false, error: "Pilih kategori kebutuhan." };
  const name = text(input.name, 80);
  const message = text(input.message, 1000);
  const whatsapp = normalizePhone(text(input.whatsapp, 25));
  if (name.length < 2) return { ok: false, error: "Nama wajib diisi." };
  if (!whatsapp || !/^\+\d{9,15}$/.test(whatsapp)) return { ok: false, error: "Nomor WhatsApp tidak valid." };
  if (message.length < 10) return { ok: false, error: "Ceritakan kebutuhan Anda (minimal 10 huruf)." };

  if (hasLink(`${name} ${message}`)) return { ok: false, error: "Tulis kebutuhan tanpa tautan, email, atau alamat website." };
  if (!allow()) return { ok: false, error: "Terlalu banyak kiriman. Coba lagi beberapa saat." };

  const state = await db.transaction(async (tx) => {
    // Kunci per tenant supaya kiriman bersamaan tidak menembus batas
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"program-inquiry:" + tenant.id}))`);
    const day = gte(Q.createdAt, new Date(Date.now() - DAY));
    const mine = eq(Q.programId, program.id);
    const total = async (where: ReturnType<typeof and>) => {
      const [r] = await tx.select({ n: count() }).from(Q).innerJoin(P, eq(P.id, Q.programId))
        .where(and(eq(P.tenantId, tenant.id), where));
      return r!.n;
    };
    // Kiriman kembar (tombol ditekan berulang / skrip mengulang) tidak disimpan dan tidak diemail lagi
    if (await total(and(mine, day, eq(Q.message, message), eq(Q.whatsapp, whatsapp)))) return "duplicate" as const;
    if (await total(day) >= INQUIRY_TENANT_DAY
      || await total(and(mine, day)) >= INQUIRY_PROGRAM_DAY
      || await total(and(mine, gte(Q.createdAt, new Date(Date.now() - HOUR)))) >= INQUIRY_PROGRAM_HOUR
      || await total(and(mine, day, eq(Q.whatsapp, whatsapp))) >= INQUIRY_NUMBER_DAY) return "full" as const;
    await tx.insert(Q).values({ programId: program.id, categoryId: category.id, name, whatsapp, message });
    return "saved" as const;
  });
  if (state === "full") return { ok: false, error: "Formulir sedang ramai. Coba lagi nanti atau hubungi salah satu peserta langsung." };

  const recipients = await db.selectDistinct({ memberId: L.memberId, email: contacts.email }).from(L)
    .innerJoin(memberBusinesses, eq(memberBusinesses.id, L.businessId))
    .innerJoin(members, eq(members.id, L.memberId))
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(and(eq(L.programId, program.id), eq(L.categoryId, category.id), publicListing(tenant)));
  const hasParticipants = recipients.length > 0;
  if (state === "duplicate") return { ok: true, sent: 0, hasParticipants };

  const orgSetting = await getSetting(createTenantDb(tenant.slug), "contact_email", "contact");
  const orgEmail = typeof orgSetting === "string" ? orgSetting.trim() : "";
  // Acak supaya bergiliran; yang tidak kebagian email tetap melihat kebutuhan ini di akunnya
  const picked = recipients.map((r) => r.email).filter((e): e is string => !!e)
    .sort(() => Math.random() - 0.5).slice(0, MAIL_PER_INQUIRY);
  // Email organisasi: paling banyak 1 per program per jam, beberapa per hari — kiriman lain dilihat di halaman program
  if (orgEmail && checkRateLimit(`program-org:${program.id}`, 1, HOUR).allowed
    && checkRateLimit(`program-org-day:${tenant.id}`, MAIL_ORG_TENANT_DAY, DAY).allowed) picked.unshift(orgEmail);
  const to = picked.filter((address) => checkRateLimit(`program-to:${address}`, MAIL_PER_RECIPIENT_DAY, DAY).allowed && mailSlot(tenant.id));

  const html = `<p>Ada pengunjung yang membutuhkan <b>${esc(category.name)}</b> lewat ${esc(program.title)}.</p>
${hasParticipants ? "" : "<p><b>Belum ada peserta di kategori ini.</b> Mohon pengurus mencarikan anggota yang cocok.</p>"}
<p>Nama: ${esc(name)}<br>WhatsApp: <a href="https://wa.me/${toWaDigits(whatsapp)}">${esc(whatsapp)}</a></p>
<p>${esc(message).replace(/\n/g, "<br>")}</p>
<p><b>Kiriman publik, belum diverifikasi.</b> Jangan mentransfer uang atau memberikan kode OTP kepada pengirim.</p>
<p>Data ini hanya untuk menanggapi kebutuhan tersebut.</p>`;
  // Tidak ditunggu: pengunjung tak perlu menunggu email
  void Promise.all(to.map((address) => sendPlatformMail({
    to: address,
    fromName: tenant.name,
    subject: `${hasParticipants ? "Kebutuhan baru" : "Kebutuhan baru (belum ada peserta)"}: ${category.name} — ${program.title}`,
    html,
  }).catch((err) => console.error("[program mail]", err))));
  return { ok: true, sent: to.length, hasParticipants };
}

/** Pengurus membuang kiriman sampah. */
export async function removeInquiry(tenant: ProgramTenant, id: string): Promise<Result> {
  if (!isUuid(id)) return { ok: false, error: "Data tidak ditemukan." };
  const rows = await db.delete(Q).where(and(eq(Q.id, id), inArray(Q.programId,
    db.select({ id: P.id }).from(P).where(eq(P.tenantId, tenant.id))))).returning({ id: Q.id });
  return rows.length ? { ok: true } : { ok: false, error: "Data tidak ditemukan." };
}

const inquiryFields = { id: Q.id, name: Q.name, whatsapp: Q.whatsapp, message: Q.message, createdAt: Q.createdAt, category: C.name };
const fresh = () => gte(Q.createdAt, new Date(Date.now() - SIX_MONTHS));

export const listInquiries = (programId: string) =>
  db.select(inquiryFields).from(Q).innerJoin(C, eq(C.id, Q.categoryId))
    .where(and(eq(Q.programId, programId), fresh())).orderBy(desc(Q.createdAt)).limit(200);

/** Anggota hanya melihat kebutuhan di kategorinya, yang masuk SESUDAH ia disetujui. */
export const memberInquiries = (tenantId: string, memberId: string) =>
  db.selectDistinct({ ...inquiryFields, program: P.title }).from(Q)
    .innerJoin(C, eq(C.id, Q.categoryId))
    .innerJoin(P, eq(P.id, Q.programId))
    .innerJoin(L, and(eq(L.categoryId, Q.categoryId), eq(L.memberId, memberId), eq(L.status, "approved"), gte(Q.createdAt, L.approvedAt)))
    .innerJoin(memberBusinesses, and(eq(memberBusinesses.id, L.businessId), eq(memberBusinesses.isActive, true)))
    .where(and(eq(P.tenantId, tenantId), fresh()))
    .orderBy(desc(Q.createdAt)).limit(100);
