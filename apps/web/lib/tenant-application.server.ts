import "server-only";

// Pengajuan organisasi: kirim, periksa, putuskan — docs/rencana-pendaftaran-tenant.md § Tahap 3.
// PEMANGGIL: userId SELALU dari sesi; keputusan hanya dari sesi platform owner/admin.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, like, or, sql } from "drizzle-orm";
import {
  db, user, members, profiles, tenants, tenantMemberships, refIkpmCabang, tenantApplications, termsAcceptances,
  verification, createTenantDb,
} from "@jalajogja/db";
import { ensurePrivateBucket, uploadPrivate, deletePrivate } from "@/lib/minio";
import { processApplicationFile } from "@/lib/producer-application-file.server";
import { provisionTenant, RESERVED_SLUGS } from "@/lib/tenant-provision.server";
import { getUpgradableProfile, findUpgradeCandidate, upgradeToMember } from "@/lib/upgrade-member.server";
import { grantUser } from "@/lib/tenant-user";
import { appUrl, getPlatformIdentity } from "@/lib/platform-account.server";
import { isValidEmailAddress, sendPlatformMail } from "@/lib/mail";
import { escapeHtml } from "@/lib/certificate-safety";
import { LEGAL_VERSION } from "@/lib/legal";
import { STATUS_LABELS, TYPE_LABELS, type ApplicationType } from "@/lib/tenant-application";

/** Bucket privat dokumen pengajuan (private-platform-applications); nama ini terlarang sebagai slug tenant. */
export const APPLICATION_BUCKET = "platform-applications";
const OPEN = ["menunggu", "perbaikan", "diproses"] as const;

async function mail(to: string, subject: string, paragraphs: string[]) {
  const html = paragraphs.map((p) => `<p>${p}</p>`).join("");
  const r = await sendPlatformMail({ to, subject, html });
  if (!r.ok) console.error("[pengajuan] email gagal:", r.error);
}
const link = (path: string) => `<a href="${appUrl()}${path}">${appUrl()}${path}</a>`;

// ── Verifikasi email akun lama ───────────────────────────────────────────────
const verifyId = (token: string) => `platform-verify:${createHash("sha256").update(token).digest("hex")}`;

export async function sendEmailVerification(userId: string) {
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
  if (!u) return;
  const token = randomBytes(32).toString("hex");
  await db.insert(verification).values({
    id: randomUUID(), identifier: verifyId(token), value: userId, expiresAt: new Date(Date.now() + 60 * 60_000),
  });
  await mail(u.email, "Verifikasi email Jalakarta", [
    "Klik tautan ini untuk memverifikasi email Anda (berlaku 1 jam). Anda harus sedang masuk di akun yang sama.",
    link(`/mulai/verifikasi?token=${token}`),
    "Bila Anda tidak merasa memintanya, abaikan saja.",
  ]);
}

/** Hanya berlaku bila token milik akun yang sedang masuk — tautan yang dikirim ke orang lain tidak bisa memverifikasi akun penyerang. */
export async function confirmEmailVerification(userId: string, token: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(token)) return false;
  const [row] = await db.delete(verification).where(and(
    eq(verification.identifier, verifyId(token)), eq(verification.value, userId), gt(verification.expiresAt, new Date()),
  )).returning({ id: verification.id });
  if (!row) return false;
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, userId));
  return true;
}

// ── Keadaan pemohon ─────────────────────────────────────────────────────────
export async function getApplicant(userId: string) {
  const [u] = await db.select({ email: user.email, name: user.name, verified: user.emailVerified }).from(user)
    .where(eq(user.id, userId)).limit(1);
  const [member] = await db.select({ name: members.name, stambuk: members.stambukNumber }).from(members)
    .where(eq(members.betterAuthUserId, userId)).limit(1);
  const profile = member ? null : await getUpgradableProfile(userId);
  // Akun publik yang datanya bentrok dengan data anggota tidak bisa dijadikan anggota otomatis
  const conflict = profile ? (await findUpgradeCandidate(profile, userId)).kind !== "none" : false;
  return {
    email: u?.email ?? "", verified: !!u?.verified, isMember: !!member,
    name: member?.name ?? profile?.name ?? u?.name ?? "",
    stambuk: member?.stambuk ?? "",
    conflict, hasIdentity: !!(member || profile),
  };
}

export async function listMyApplications(userId: string) {
  return db.select().from(tenantApplications).where(eq(tenantApplications.userId, userId))
    .orderBy(desc(tenantApplications.createdAt)).limit(20);
}

/** PC IKPM yang belum punya tenant. */
export async function availableCabang() {
  return db.select({ id: refIkpmCabang.id, nama: refIkpmCabang.nama }).from(refIkpmCabang)
    .where(and(eq(refIkpmCabang.isActive, true),
      sql`not exists (select 1 from ${tenants} where ${tenants.refCabangId} = ${refIkpmCabang.id})`))
    .orderBy(refIkpmCabang.nama);
}

// ── Kirim ───────────────────────────────────────────────────────────────────
export type ApplicationInput = {
  type: string; name: string; slug: string; refCabangId: string; marhalahYear: string; marhalahPeriod: string;
  position: string; stambuk: string; domain: string; note: string; agreed: boolean; file: Buffer | null; fileName: string;
};

type Target = { type: ApplicationType; slug: string; refCabangId: string | null; marhalahYear: number | null; marhalahPeriod: "awal" | "akhir" | null };

/** Alamat, cabang, dan angkatan belum dipakai tenant lain. */
async function conflictWith(t: Target): Promise<string | null> {
  if (!/^[a-z][a-z0-9-]{2,19}$/.test(t.slug)) return "Alamat web 3–20 karakter: huruf kecil, angka, tanda hubung; diawali huruf.";
  if (RESERVED_SLUGS.has(t.slug)) return "Alamat web itu dipakai halaman platform. Pilih yang lain.";
  const [slug] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, t.slug)).limit(1);
  if (slug) return "Alamat web itu sudah dipakai.";
  if (t.type === "cabang") {
    const [c] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.refCabangId, t.refCabangId!)).limit(1);
    if (c) return "PC IKPM itu sudah terdaftar.";
  }
  if (t.type === "marhalah") {
    const [m] = await db.select({ id: tenants.id }).from(tenants).where(and(
      eq(tenants.tenantType, "marhalah"), eq(tenants.marhalahYear, t.marhalahYear!),
      t.marhalahPeriod ? eq(tenants.marhalahPeriod, t.marhalahPeriod) : undefined,
    )).limit(1);
    if (m) return "Marhalah itu sudah terdaftar.";
  }
  return null;
}

export async function submitApplication(userId: string, input: ApplicationInput): Promise<string | null> {
  if (!input.agreed) return "Centang persetujuan lebih dulu.";
  const applicant = await getApplicant(userId);
  if (!applicant.verified) return "Verifikasi email Anda lebih dulu.";
  if (!applicant.hasIdentity) return "Akun ini belum punya profil. Hubungi pengelola.";
  if (applicant.conflict) return "Nomor atau email Anda sudah tercatat di data anggota lain. Hubungi pengelola.";

  const [current] = await db.select().from(tenantApplications)
    .where(and(eq(tenantApplications.userId, userId), inArray(tenantApplications.status, [...OPEN]))).limit(1);
  if (current && current.status !== "perbaikan") return "Anda sudah punya pengajuan yang sedang diperiksa.";

  const type = (["cabang", "forum", "marhalah"] as const).find((t) => t === input.type);
  if (!type) return "Pilih jenis organisasi.";
  const name = input.name.trim().slice(0, 150);
  const position = input.position.trim().slice(0, 80);
  const stambuk = input.stambuk.trim().slice(0, 30);
  const domain = input.domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").slice(0, 100);
  if (!name) return "Nama organisasi wajib diisi.";
  if (!position) return "Jabatan Anda wajib diisi.";
  if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return "Nama domain tidak valid.";

  let refCabangId: string | null = null, marhalahYear: number | null = null, marhalahPeriod: "awal" | "akhir" | null = null;
  if (type === "cabang") {
    if (!/^[0-9a-f-]{36}$/i.test(input.refCabangId)) return "Pilih PC IKPM.";
    const [ref] = await db.select({ id: refIkpmCabang.id }).from(refIkpmCabang).where(eq(refIkpmCabang.id, input.refCabangId)).limit(1);
    if (!ref) return "PC IKPM tidak ditemukan.";
    refCabangId = ref.id;
  }
  if (type === "marhalah") {
    marhalahYear = Number(input.marhalahYear);
    if (!Number.isInteger(marhalahYear) || marhalahYear < 1930 || marhalahYear > new Date().getFullYear()) return "Tahun lulus tidak valid.";
    if (marhalahYear === 1999) {
      marhalahPeriod = input.marhalahPeriod === "awal" || input.marhalahPeriod === "akhir" ? input.marhalahPeriod : null;
      if (!marhalahPeriod) return "Untuk 1999, pilih awal atau akhir.";
    }
  }
  const slug = input.slug.trim().toLowerCase();
  const conflict = await conflictWith({ type, slug, refCabangId, marhalahYear, marhalahPeriod });
  if (conflict) return conflict;

  // Surat marhalah wajib; SK cabang/forum boleh dikosongkan
  if (type === "marhalah" && !input.file && !current?.fileKey) return "Unggah surat pernyataan Ketua Marhalah.";
  let file: { fileKey: string; fileMime: string; fileName: string } | null = null;
  if (input.file) {
    const processed = await processApplicationFile(input.file, "document");
    if (!processed.ok) return processed.error;
    const fileKey = `${userId.replace(/[^A-Za-z0-9_-]/g, "")}/${randomUUID()}.${processed.ext}`;
    await ensurePrivateBucket(APPLICATION_BUCKET);
    await uploadPrivate(APPLICATION_BUCKET, fileKey, processed.body, processed.mime);
    file = { fileKey, fileMime: processed.mime, fileName: input.fileName.slice(0, 150) };
  }

  const values = {
    type, name, slug, refCabangId, marhalahYear, marhalahPeriod, position, stambuk: stambuk || null,
    domain: domain || null, note: input.note.trim().slice(0, 1000) || null, ...file,
    status: "menunggu" as const, updatedAt: new Date(),
  };
  try {
    if (current) {
      const [row] = await db.update(tenantApplications).set(values)
        .where(and(eq(tenantApplications.id, current.id), eq(tenantApplications.status, "perbaikan")))
        .returning({ id: tenantApplications.id });
      if (!row) return "Pengajuan sudah berubah. Muat ulang halaman.";
      if (file && current.fileKey) await deletePrivate(APPLICATION_BUCKET, current.fileKey).catch(() => {});
    } else {
      await db.insert(tenantApplications).values({ userId, ...values });
    }
  } catch (err) {
    if (file) await deletePrivate(APPLICATION_BUCKET, file.fileKey).catch(() => {});
    if ((err as { code?: string }).code === "23505") return "Anda sudah punya pengajuan yang sedang diperiksa.";
    throw err;
  }
  await db.insert(termsAcceptances).values({ userId, version: LEGAL_VERSION, context: "pengajuan" });

  const brand = await getPlatformIdentity();
  await mail(applicant.email, `Pengajuan ${name} kami terima`, [
    `Pengajuan <strong>${escapeHtml(name)}</strong> sudah masuk dan menunggu pemeriksaan.`, `Lihat statusnya: ${link("/mulai")}`,
  ]);
  if (brand.email && isValidEmailAddress(brand.email)) {
    await mail(brand.email, `Pengajuan organisasi baru: ${name}`, [
      `${escapeHtml(applicant.name)} mengajukan <strong>${escapeHtml(name)}</strong> (${TYPE_LABELS[type]}).`, link("/platform/pengajuan"),
    ]);
  }
  return null;
}

// ── Keputusan platform ──────────────────────────────────────────────────────
export async function listApplications() {
  return db.select({ application: tenantApplications, email: user.email, applicant: user.name })
    .from(tenantApplications).innerJoin(user, eq(user.id, tenantApplications.userId))
    .orderBy(sql`case when ${tenantApplications.status} = 'menunggu' then 0 else 1 end`, desc(tenantApplications.updatedAt))
    .limit(200);
}

export async function getApplication(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(tenantApplications).where(eq(tenantApplications.id, id)).limit(1);
  return row ?? null;
}

export type Decision = "setujui" | "perbaikan" | "tolak";

export async function decideApplication(id: string, decision: Decision, note: string, reviewer: string): Promise<string | null> {
  const app = await getApplication(id);
  if (!app) return "Pengajuan tidak ditemukan.";
  const reason = note.trim().slice(0, 1000);
  if (decision !== "setujui" && !reason) return "Tulis alasannya untuk pemohon.";
  const reviewed = { reviewedBy: reviewer, reviewedAt: new Date(), updatedAt: new Date() };
  // Sekali jalan: dua admin tidak bisa memutuskan pengajuan yang sama
  const claim = (status: "diproses" | "perbaikan" | "ditolak") => db.update(tenantApplications)
    .set({ status, reviewNote: reason || null, ...reviewed })
    .where(and(eq(tenantApplications.id, id), eq(tenantApplications.status, "menunggu")))
    .returning({ id: tenantApplications.id });
  const applicant = await getApplicant(app.userId);

  if (decision !== "setujui") {
    const status = decision === "tolak" ? "ditolak" as const : "perbaikan" as const;
    if (!(await claim(status)).length) return "Pengajuan sudah diputuskan. Muat ulang halaman.";
    await mail(applicant.email, `Pengajuan ${app.name}: ${STATUS_LABELS[status]}`, [
      `Pengajuan <strong>${escapeHtml(app.name)}</strong>: ${STATUS_LABELS[status].toLowerCase()}.`,
      `Catatan: ${escapeHtml(reason)}`, link("/mulai"),
    ]);
    return null;
  }

  if (!applicant.verified || !applicant.hasIdentity) return "Akun pemohon belum terverifikasi atau belum punya profil.";
  if (applicant.conflict) return "Nomor/email pemohon bentrok dengan data anggota lain. Rapikan dulu di data anggota.";
  const conflict = await conflictWith(app);
  if (conflict) return conflict;
  if (!(await claim("diproses")).length) return "Pengajuan sudah diputuskan. Muat ulang halaman.";

  const revert = () => db.update(tenantApplications).set({ status: "menunggu" }).where(eq(tenantApplications.id, id));
  const tenant = await provisionTenant({
    name: app.name, slug: app.slug, tenantType: app.type, marhalahYear: app.marhalahYear,
    marhalahPeriod: app.marhalahPeriod, parentTenantId: null, refCabangId: app.refCabangId,
  });
  if ("error" in tenant) { await revert(); return tenant.error; }

  let ownerError: string | null = null;
  try {
    // Akun publik dijadikan anggota dengan aturan yang sama seperti di website organisasi
    if (!applicant.isMember) {
      const up = await upgradeToMember(app.userId, { slug: tenant.slug, agreed: true, name: applicant.name, stambuk: app.stambuk ?? "" });
      if (!up.ok) ownerError = up.error;
    }
    if (!ownerError) {
      const [member] = await db.select({ id: members.id }).from(members).where(eq(members.betterAuthUserId, app.userId)).limit(1);
      // Owner selalu anggota aktif dengan tipe sesuai organisasi, walau barisnya sudah ada
      const membership = {
        status: "active" as const, membershipType: app.type,
        ...(app.type === "forum" ? { forumStatus: "active" as const } : {}),
      };
      await db.insert(tenantMemberships)
        .values({ tenantId: tenant.id, memberId: member!.id, registeredVia: "admin", ...membership })
        .onConflictDoUpdate({ target: [tenantMemberships.tenantId, tenantMemberships.memberId], set: membership });
      const { db: tdb, schema } = createTenantDb(tenant.slug);
      if (!(await grantUser(tdb, schema, { betterAuthUserId: app.userId, memberId: member!.id, role: "owner" })))
        ownerError = "Gagal memberi akses owner.";
    }
  } catch (err) {
    console.error("[pengajuan] gagal menyiapkan owner:", err);
    ownerError = "Gagal menyiapkan akun owner.";
  }
  // Tenant sudah terbentuk: pengajuan tetap disetujui; owner bisa dipasang manual di halaman tenant
  await db.update(tenantApplications).set({ status: "disetujui", tenantId: tenant.id }).where(eq(tenantApplications.id, id));
  if (ownerError) return `Organisasi dibuat, tetapi owner belum terpasang (${ownerError}). Pasang lewat halaman Tenant.`;

  await mail(applicant.email, `${app.name} disetujui`, [
    `<strong>${escapeHtml(app.name)}</strong> sudah disetujui. Anda menjadi owner.`,
    `Buka dashboard: ${link(`/app/${tenant.slug}/dashboard`)}`,
    ...(reason ? [`Catatan: ${escapeHtml(reason)}`] : []),
  ]);
  return null;
}
