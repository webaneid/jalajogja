import "server-only";

// Persetujuan anggota atas perubahan data sensitif oleh admin (ADR-0007, § 12).
// PEMANGGIL fungsi "ajukan/beri tahu" wajib sudah memastikan hak admin atas memberId.

import { and, desc, eq, gt, inArray } from "drizzle-orm";
import {
  db, members, contacts, tenants, tenantMemberships, user, memberChangeRequests as requests,
  encryptPii, decryptPii, hashPiiForLookup, generateMemberNumber, syncAutoTenantMemberships,
  type MemberChangeSet,
} from "@jalajogja/db";
import { normalizePhone } from "@/lib/phone";
import { bumpEditVersion } from "@/lib/member-lock.server";

export const MEMBER_FIELDS = ["name", "nik", "birthDate", "graduationYear", "graduationPeriod"] as const;
export const CONTACT_FIELDS = ["phone", "whatsapp", "email", "isPhonePublic", "isWhatsappPublic", "isEmailPublic"] as const;
type MemberField = typeof MEMBER_FIELDS[number];
type ContactField = typeof CONTACT_FIELDS[number];

export const FIELD_LABELS: Record<string, string> = {
  name: "Nama", nik: "NIK", birthDate: "Tanggal lahir", graduationYear: "Tahun lulus", graduationPeriod: "Periode angkatan",
  phone: "Nomor HP", whatsapp: "WhatsApp", email: "Email", isPhonePublic: "HP tampil publik",
  isWhatsappPublic: "WhatsApp tampil publik", isEmailPublic: "Email tampil publik",
};

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NOTICE_GAP_MS = 60 * 60 * 1000;

async function loadCurrent(memberId: string) {
  const [row] = await db.select({
    name: members.name, nik: members.nik, birthDate: members.birthDate,
    graduationYear: members.graduationYear, graduationPeriod: members.graduationPeriod,
    userId: members.betterAuthUserId, contactId: members.contactId, memberNumber: members.memberNumber,
    cabang: members.primaryCabangRefId,
    phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email,
    isPhonePublic: contacts.isPhonePublic, isWhatsappPublic: contacts.isWhatsappPublic, isEmailPublic: contacts.isEmailPublic,
  }).from(members).leftJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, memberId)).limit(1);
  return row ?? null;
}
type Current = NonNullable<Awaited<ReturnType<typeof loadCurrent>>>;

/** Bentuk baku untuk dibandingkan: kosong = null, NIK didekripsi. */
function norm(field: string, v: unknown): unknown {
  if (field === "nik") return v ? (decryptPii(v as string) ?? null) : null;
  if (field.startsWith("is")) return !!v;
  if (field === "phone" || field === "whatsapp") return normalizePhone(v as string | null) || null;
  if (field === "email") return (v as string | null)?.trim().toLowerCase() || null;
  if (typeof v === "string") return v.trim() || null;
  return v ?? null;
}

/** Anggota punya akun dan yang mengubah bukan dirinya sendiri. */
export async function needsApproval(memberId: string, actorUserId: string): Promise<boolean> {
  const [m] = await db.select({ userId: members.betterAuthUserId }).from(members).where(eq(members.id, memberId)).limit(1);
  return !!m?.userId && m.userId !== actorUserId;
}

/** Admin tidak boleh mengubah pilihan "tampil publik" entri milik anggota yang punya akun. */
export function stripPublicFlags<T extends object>(entries: T[]): T[] {
  return entries.map((e) => {
    const copy = { ...e } as Record<string, unknown>;
    delete copy.isPhonePublic; delete copy.isWhatsappPublic; delete copy.isEmailPublic;
    delete copy.showMap; // saklar peta juga milik anggota
    copy.hideMapIfMoved = true; // pin dipindah orang lain → tidak boleh langsung tampil (§ 7 rencana-peta)
    return copy as T;
  });
}

/**
 * Ajukan perubahan. `incoming` hanya memuat field yang dikirim form; yang sama dengan nilai sekarang diabaikan.
 * Digabung dengan permintaan yang masih menunggu. Mengembalikan true bila ada yang menunggu persetujuan.
 */
export async function requestChange(p: {
  slug: string; tenantId: string; memberId: string; actorUserId: string;
  incoming: Partial<Record<MemberField | ContactField, unknown>>;
}): Promise<boolean> {
  const current = await loadCurrent(p.memberId);
  if (!current) return false;

  const pendingWhere = and(eq(requests.memberId, p.memberId), eq(requests.tenantId, p.tenantId), eq(requests.status, "pending"));
  const [old] = await db.select().from(requests).where(pendingWhere).limit(1);
  const live = !!old && old.expiresAt > new Date();
  const base: MemberChangeSet = live ? old.changes : {};
  const changes: MemberChangeSet = { ...base };
  const asked: string[] = [];
  let dirty = false;

  for (const field of [...MEMBER_FIELDS, ...CONTACT_FIELDS]) {
    if (!(field in p.incoming) || p.incoming[field] === undefined) continue;
    asked.push(field);
    const from = norm(field, current[field as keyof Current]);
    const raw = p.incoming[field];
    const to = field === "nik" ? (String(raw ?? "").trim() || null) : norm(field, raw);
    // Dikembalikan ke nilai sekarang = usulan field ini ditarik
    if (from === to) {
      if (field in changes) { delete changes[field]; dirty = true; }
      continue;
    }
    if (field in base && norm(field, base[field].to) === to) continue;
    // NIK tidak disimpan polos
    changes[field] = field === "nik"
      ? { from: current.nik ?? null, to: to ? encryptPii(to as string) : null }
      : { from, to };
    dirty = true;
  }
  const waiting = asked.some((f) => f in changes);
  if (!dirty) return waiting;

  const actorName = await db.select({ name: user.name }).from(user).where(eq(user.id, p.actorUserId)).limit(1)
    .then((r) => r[0]?.name ?? "Pengurus");
  // Isi permintaan tidak pernah diubah di tempat: yang lama ditutup, yang baru ber-ID baru,
  // sehingga anggota tidak bisa menyetujui sesuatu yang belum ia lihat
  await db.transaction(async (tx) => {
    if (old) await tx.update(requests).set({ status: "cancelled", decidedAt: new Date() }).where(and(eq(requests.id, old.id), eq(requests.status, "pending")));
    if (Object.keys(changes).length) {
      await tx.insert(requests).values({
        memberId: p.memberId, tenantId: p.tenantId, requestedBy: p.actorUserId, requestedByName: actorName,
        changes, expiresAt: new Date(Date.now() + TTL_MS),
      });
    }
  });

  if (!live && Object.keys(changes).length) await sendNotice(p.slug, p.memberId, "approval");
  return waiting;
}

/** Pemberitahuan perubahan yang langsung berlaku — paling banyak satu email per jam. */
export async function notifyDirectChange(p: { slug: string; tenantId: string; memberId: string; actorUserId: string; section: string }) {
  if (!(await needsApproval(p.memberId, p.actorUserId))) return;
  const [recent] = await db.select({ id: requests.id }).from(requests)
    .where(and(eq(requests.memberId, p.memberId), eq(requests.tenantId, p.tenantId), eq(requests.status, "notice"),
      gt(requests.createdAt, new Date(Date.now() - NOTICE_GAP_MS)))).limit(1);
  if (recent) return;
  await db.insert(requests).values({
    memberId: p.memberId, tenantId: p.tenantId, requestedBy: p.actorUserId, status: "notice",
    changes: { section: { from: null, to: p.section } }, expiresAt: new Date(),
  });
  await sendNotice(p.slug, p.memberId, "direct");
}

async function sendNotice(slug: string, memberId: string, kind: "approval" | "direct") {
  try {
    const [m] = await db.select({ name: members.name, email: user.email, phone: contacts.phone, whatsapp: contacts.whatsapp })
      .from(members)
      .innerJoin(user, eq(user.id, members.betterAuthUserId))
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .where(eq(members.id, memberId)).limit(1);
    if (!m) return;
    const { createTenantDb } = await import("@jalajogja/db");
    const { waAppUrl, resolveOrgName } = await import("@/lib/wa-notify");
    const { sendMailForTenant } = await import("@/lib/mail-dispatch.server");
    const tenantDb = createTenantDb(slug);
    const org = await resolveOrgName(tenantDb, slug);
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const url = await waAppUrl(slug, kind === "approval" ? "/akun/persetujuan" : "/akun");
    // Tidak rahasia (tautan wajib login) → boleh lewat WhatsApp tenant
    const to = m.whatsapp || m.phone;
    if (to) {
      const { sendWaNotification } = await import("@/lib/whatsapp");
      const text = kind === "approval"
        ? `Pengurus ${org} mengajukan perubahan data Anda. Masuk dan putuskan (maksimal 7 hari): ${url}`
        : `Pengurus ${org} memperbarui data keanggotaan Anda: ${url}`;
      const wa = await sendWaNotification({ slug, event: "member_welcome", to, message: text, skipEventToggle: true })
        .catch(() => ({ ok: false as const }));
      if (wa.ok) return;
    }
    if (!m.email) return;

    await sendMailForTenant(tenantDb, {
      to: m.email,
      subject: kind === "approval" ? `Perlu persetujuan Anda — ${org}` : `Data keanggotaan Anda diperbarui — ${org}`,
      html: `<p>Assalamu'alaikum ${esc(m.name)},</p><p>${kind === "approval"
        ? `Pengurus <strong>${esc(org)}</strong> mengajukan perubahan data Anda. Perubahan baru berlaku setelah Anda setujui (maksimal 7 hari).`
        : `Pengurus <strong>${esc(org)}</strong> memperbarui data keanggotaan Anda.`}</p>
        <p><a href="${esc(url)}">${kind === "approval" ? "Lihat dan putuskan" : "Lihat data saya"}</a></p>`,
    });
  } catch (err) {
    console.error("[member-change] gagal kirim pemberitahuan:", err);
  }
}

// ─── Baca ────────────────────────────────────────────────────────────────────

const pendingFilter = () => and(eq(requests.status, "pending"), gt(requests.expiresAt, new Date()));

/** Untuk halaman admin: permintaan tenant INI yang masih menunggu. */
export async function getPendingForTenant(tenantId: string, memberId: string) {
  const [row] = await db.select().from(requests)
    .where(and(pendingFilter(), eq(requests.memberId, memberId), eq(requests.tenantId, tenantId))).limit(1);
  return row ? { id: row.id, fields: Object.keys(row.changes).map((f) => FIELD_LABELS[f] ?? f) } : null;
}

/** Untuk anggota: semua permintaan atas dirinya, dengan nilai terbaca. */
export async function getPendingForUser(userId: string) {
  const rows = await db.select({
    id: requests.id, changes: requests.changes, by: requests.requestedByName, org: tenants.name, createdAt: requests.createdAt,
  }).from(requests)
    .innerJoin(members, and(eq(members.id, requests.memberId), eq(members.betterAuthUserId, userId)))
    .innerJoin(tenants, eq(tenants.id, requests.tenantId))
    .where(pendingFilter()).orderBy(desc(requests.createdAt));
  const show = (field: string, v: unknown) => {
    if (field === "nik") return v ? (decryptPii(v as string) ?? "—") : "—";
    if (typeof v === "boolean") return v ? "Ya" : "Tidak";
    return v === null || v === undefined || v === "" ? "—" : String(v);
  };
  return rows.map((r) => ({
    id: r.id, org: r.org, by: r.by,
    items: Object.entries(r.changes).map(([f, c]) => ({ label: FIELD_LABELS[f] ?? f, from: show(f, c.from), to: show(f, c.to) })),
  }));
}

export async function cancelRequest(tenantId: string, requestId: string) {
  await db.update(requests).set({ status: "cancelled", decidedAt: new Date() })
    .where(and(eq(requests.id, requestId), eq(requests.tenantId, tenantId), eq(requests.status, "pending")));
}

// ─── Keputusan anggota ───────────────────────────────────────────────────────

export async function decideRequest(userId: string, requestId: string, approve: boolean): Promise<{ success: boolean; error?: string }> {
  const [req] = await db.select({ r: requests }).from(requests)
    .innerJoin(members, and(eq(members.id, requests.memberId), eq(members.betterAuthUserId, userId)))
    .where(and(eq(requests.id, requestId), pendingFilter())).limit(1)
    .then((rows) => rows.map((x) => x.r));
  if (!req) return { success: false, error: "Permintaan tidak ditemukan atau sudah tidak berlaku." };

  const close = (status: string) => db.update(requests).set({ status, decidedAt: new Date() })
    .where(and(eq(requests.id, req.id), eq(requests.status, "pending"))).returning({ id: requests.id });
  if (!approve) { await close("rejected"); return { success: true }; }

  const [membership] = await db.select({ id: tenantMemberships.id }).from(tenantMemberships)
    .where(and(eq(tenantMemberships.memberId, req.memberId), eq(tenantMemberships.tenantId, req.tenantId))).limit(1);
  const current = await loadCurrent(req.memberId);
  const stale = !membership || !current || Object.entries(req.changes).some(
    ([f, c]) => norm(f, current[f as keyof Current]) !== norm(f, c.from));
  if (stale) {
    await close("stale");
    return { success: false, error: "Data sudah berubah sejak diajukan. Minta pengurus mengajukan ulang." };
  }
  // Di luar transaksi: tidak boleh ada yang sedang mengedit, dan form admin yang terbuka jadi basi
  if (!(await bumpEditVersion(req.memberId, userId)))
    return { success: false, error: "Data Anda sedang diedit. Coba lagi beberapa menit lagi." };

  const memberPatch: Record<string, unknown> = {};
  const contactPatch: Record<string, unknown> = {};
  for (const [f, c] of Object.entries(req.changes)) {
    if ((MEMBER_FIELDS as readonly string[]).includes(f)) memberPatch[f] = c.to;
    else if ((CONTACT_FIELDS as readonly string[]).includes(f)) contactPatch[f] = c.to;
  }
  if ("nik" in memberPatch) {
    memberPatch.nikHash = hashPiiForLookup(memberPatch.nik ? decryptPii(memberPatch.nik as string) : null);
  }
  if (memberPatch.birthDate && !current.memberNumber) {
    memberPatch.memberNumber = await generateMemberNumber(db, memberPatch.birthDate as string);
  }

  try {
    await db.transaction(async (tx) => {
      const claimed = await tx.update(requests).set({ status: "approved", decidedAt: new Date() })
        .where(and(eq(requests.id, req.id), eq(requests.status, "pending"))).returning({ id: requests.id });
      if (!claimed.length) throw new Error("sudah diputuskan");
      if (Object.keys(memberPatch).length) {
        await tx.update(members).set({ ...memberPatch, updatedAt: new Date() }).where(eq(members.id, req.memberId));
      }
      if (Object.keys(contactPatch).length) {
        if (current.contactId) {
          await tx.update(contacts).set({ ...contactPatch, updatedAt: new Date() }).where(eq(contacts.id, current.contactId));
        } else {
          const [c] = await tx.insert(contacts).values(contactPatch).returning({ id: contacts.id });
          await tx.update(members).set({ contactId: c.id }).where(eq(members.id, req.memberId));
        }
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? `${err.message} ${(err.cause as Error | undefined)?.message ?? ""}` : "";
    if (msg.includes("members_nik_hash")) return { success: false, error: "NIK itu sudah terdaftar pada anggota lain." };
    console.error("[decideRequest]", err);
    return { success: false, error: "Gagal menerapkan perubahan." };
  }

  if ("graduationYear" in memberPatch || "graduationPeriod" in memberPatch) {
    const after = await loadCurrent(req.memberId);
    if (after) await syncAutoTenantMemberships(db, req.memberId, after.cabang ?? undefined, after.graduationYear ?? undefined,
      (after.graduationPeriod as "awal" | "akhir" | null) ?? undefined);
  }
  return { success: true };
}

/** Dipakai import: anggota yang sudah punya akun. */
export async function hasAccount(memberIds: string[]): Promise<Set<string>> {
  if (!memberIds.length) return new Set();
  const rows = await db.select({ id: members.id, userId: members.betterAuthUserId }).from(members).where(inArray(members.id, memberIds));
  return new Set(rows.filter((r) => r.userId).map((r) => r.id));
}
