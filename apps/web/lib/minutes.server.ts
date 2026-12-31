import "server-only";
// Notulensi: izin, pencarian orang, simpan + salin ke data rapat Laporan Tahunan.
import { and, asc, eq, ilike, inArray, isNotNull, like } from "drizzle-orm";
import { db, members, tenantMemberships, user, createTenantDb, type MinutesAttendee } from "@jalajogja/db";
import { getTenantAccess, type TenantAccessResult } from "@/lib/tenant";
import { tenantMembershipConditions } from "@/lib/tenant-membership.server";
import { canDelete, canWrite, getPermission } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";
import { currentOfficer } from "@/lib/officer-term.server";
import { decisionsDoc, parseMinutes, type MinutesInput } from "@/lib/minutes";

export type MinutesAccess = TenantAccessResult & {
  canWrite: boolean; canDelete: boolean;
  /** Level "Sendiri": hanya notulen yang ia catat */
  ownOnly: boolean;
};
export type Person = { kind: "member" | "contact"; id: string; name: string; note: string };
type Result<T = object> = ({ success: true } & T) | { success: false; error: string };
const fail = (error: string) => ({ success: false as const, error });

export async function minutesAccess(slug: string): Promise<MinutesAccess | null> {
  const access = await getTenantAccess(slug);
  if (!access) return null;
  const level = getPermission(access.tenantUser, "notulensi");
  if (level === "none") return null;
  return {
    ...access,
    canWrite: canWrite(access.tenantUser, "notulensi"),
    canDelete: canDelete(access.tenantUser, "notulensi"),
    ownOnly: level === "own",
  };
}

/** Satu notulen milik tenant ini yang boleh dilihat akun ini. */
export async function getMinutes(slug: string, access: MinutesAccess, id: string) {
  if (!isUuid(id)) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.meetingMinutes;
  const [row] = await tdb.select().from(t)
    .where(and(eq(t.id, id), access.ownOnly ? eq(t.notulisUserId, access.tenantUser.id) : undefined)).limit(1);
  return row ?? null;
}

/** Pengurus periode berjalan — calon pimpinan rapat. */
export async function activeOfficers(slug: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const rows = await tdb.select({ id: schema.officers.id, memberId: schema.officers.memberId, position: schema.officers.position })
    .from(schema.officers).where(currentOfficer(createTenantDb(slug)))
    .orderBy(asc(schema.officers.sortOrder), asc(schema.officers.position));
  if (!rows.length) return [];
  const names = new Map((await db.select({ id: members.id, name: members.name }).from(members)
    .where(inArray(members.id, rows.map((r) => r.memberId)))).map((m) => [m.id, m.name]));
  return rows.map((r) => ({ ...r, name: names.get(r.memberId) ?? "—" }));
}

const contactNote = (c: { title: string | null; organization: string | null }) =>
  [c.title, c.organization].filter(Boolean).join(", ") || "Tamu";

export async function searchPeople(slug: string, access: MinutesAccess, q: string): Promise<Person[]> {
  const term = (typeof q === "string" ? q.trim().slice(0, 60) : "").replace(/[\\%_]/g, "");
  if (term.length < 2) return [];
  const { db: tdb, schema } = createTenantDb(slug);
  const c = schema.letterContacts;
  const [found, contacts, officers] = await Promise.all([
    db.selectDistinct({ id: members.id, name: members.name }).from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .where(and(...tenantMembershipConditions(access.tenant.id, access.tenant.tenantType), ilike(members.name, `%${term}%`)))
      .orderBy(asc(members.name)).limit(15),
    tdb.select({ id: c.id, name: c.name, title: c.title, organization: c.organization }).from(c)
      .where(ilike(c.name, `%${term}%`)).orderBy(asc(c.name)).limit(10),
    activeOfficers(slug),
  ]);
  const position = new Map(officers.map((o) => [o.memberId, o.position]));
  const people = new Map<string, Person>();
  // Pengurus selalu ketemu walau keanggotaannya tercatat di tenant lain
  for (const o of officers) {
    if (o.name.toLowerCase().includes(term.toLowerCase())) people.set(o.memberId, { kind: "member", id: o.memberId, name: o.name, note: o.position });
  }
  for (const m of found) people.set(m.id, { kind: "member", id: m.id, name: m.name, note: position.get(m.id) ?? "Anggota" });
  return [...people.values(), ...contacts.map((x) => ({ kind: "contact" as const, id: x.id, name: x.name, note: contactNote(x) }))];
}

/** Tamu luar baru disimpan ke Kontak Surat supaya bisa dipilih lagi. */
export async function addGuest(slug: string, input: { name: string; title: string; organization: string }): Promise<Result<{ person: Person }>> {
  const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 150) : "");
  const name = clean(input?.name), title = clean(input?.title) || null, organization = clean(input?.organization) || null;
  if (name.length < 2) return fail("Nama tamu wajib diisi.");
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.insert(schema.letterContacts).values({ name, title, organization }).returning({ id: schema.letterContacts.id });
  return { success: true, person: { kind: "contact", id: row!.id, name, note: contactNote({ title, organization }) } };
}

export async function saveMinutes(slug: string, access: MinutesAccess, id: string | null, input: MinutesInput): Promise<Result<{ id: string }>> {
  if (!access.canWrite) return fail("Anda tidak berhak mengubah notulensi.");
  const parsed = parseMinutes(input);
  if (!parsed.ok) return fail(parsed.error);
  const existing = id === null ? null : await getMinutes(slug, access, id);
  if (id !== null && !existing) return fail("Notulen tidak ditemukan.");

  const { db: tdb, schema } = createTenantDb(slug);

  // Pimpinan rapat: pengurus aktif, atau yang sudah tersimpan di notulen ini
  const officers = await activeOfficers(slug);
  const leader = officers.find((o) => o.id === parsed.leaderOfficerId);
  const keptLeader = !leader && existing?.leaderOfficerId === parsed.leaderOfficerId;
  if (!leader && !keptLeader) return fail("Pimpinan rapat harus pengurus.");

  // Nama peserta diambil dari database; yang sudah tersimpan mempertahankan salinannya
  const saved = new Map((existing?.attendees ?? []).map((a) => [`${a.kind}:${a.id}`, a]));
  const fresh = parsed.attendees.filter((a) => !saved.has(`${a.kind}:${a.id}`));
  const memberIds = fresh.filter((a) => a.kind === "member").map((a) => a.id);
  const contactIds = fresh.filter((a) => a.kind === "contact").map((a) => a.id);
  const c = schema.letterContacts;
  const [found, contacts] = await Promise.all([
    memberIds.length
      ? db.selectDistinct({ id: members.id, name: members.name }).from(tenantMemberships)
          .innerJoin(members, eq(members.id, tenantMemberships.memberId))
          .where(and(...tenantMembershipConditions(access.tenant.id, access.tenant.tenantType), inArray(members.id, memberIds)))
      : [],
    contactIds.length
      ? tdb.select({ id: c.id, name: c.name, title: c.title, organization: c.organization }).from(c).where(inArray(c.id, contactIds))
      : [],
  ]);
  const people = new Map<string, { name: string; note: string }>();
  for (const o of officers) people.set(`member:${o.memberId}`, { name: o.name, note: o.position });
  for (const m of found) if (!people.has(`member:${m.id}`)) people.set(`member:${m.id}`, { name: m.name, note: "Anggota" });
  for (const x of contacts) people.set(`contact:${x.id}`, { name: x.name, note: contactNote(x) });

  const attendees: MinutesAttendee[] = [];
  for (const a of parsed.attendees) {
    const key = `${a.kind}:${a.id}`;
    const person = saved.get(key) ?? people.get(key);
    if (!person) return fail("Ada peserta yang tidak terdaftar di organisasi ini.");
    attendees.push({ kind: a.kind, id: a.id, name: person.name, note: person.note, status: a.status });
  }

  const values = { ...parsed.values };
  if (values.photoIds.length) {
    const images = await tdb.select({ id: schema.media.id }).from(schema.media)
      .where(and(inArray(schema.media.id, values.photoIds), like(schema.media.mimeType, "image/%")));
    const ok = new Set(images.map((m) => m.id));
    values.photoIds = values.photoIds.filter((p) => ok.has(p));
  }

  // Notulis = pencatat pertama; tidak berganti saat disunting orang lain
  let notulis = { notulisUserId: existing?.notulisUserId ?? null, notulisName: existing?.notulisName ?? "" };
  if (!existing) {
    const [own] = access.tenantUser.memberId
      ? await db.select({ name: members.name }).from(members).where(eq(members.id, access.tenantUser.memberId)).limit(1)
      : [];
    notulis = { notulisUserId: access.tenantUser.id, notulisName: own?.name ?? (await accountName(access.userId)) };
  }

  const row = {
    ...values, ...notulis, attendees,
    leaderOfficerId: parsed.leaderOfficerId,
    leaderName: leader?.name ?? existing!.leaderName,
    leaderPosition: leader?.position ?? existing!.leaderPosition,
  };

  const savedId = await tdb.transaction(async (tx) => {
    const t = schema.meetingMinutes;
    let minutesId = existing?.id ?? "";
    if (existing) {
      // Sudah ditandatangani = isi terkunci. Baris notulen dikunci agar tidak berpapasan dengan penandatanganan.
      await tx.select({ id: t.id }).from(t).where(eq(t.id, existing.id)).for("update");
      const s = schema.minutesSignatures;
      const [signed] = await tx.select({ id: s.id }).from(s).where(and(eq(s.minutesId, existing.id), isNotNull(s.signedAt))).limit(1);
      if (signed) return null;
    }
    if (existing) await tx.update(t).set({ ...row, updatedAt: new Date() }).where(eq(t.id, existing.id));
    else minutesId = (await tx.insert(t).values(row).returning({ id: t.id }))[0]!.id;

    if (hasReportModule(access.tenant.tenantType)) {
      const report = {
        kind: "rapat" as const, program: null, title: row.title, startDate: row.meetingDate, endDate: null,
        location: row.location, audience: row.audience,
        participants: attendees.filter((a) => a.status === "hadir").length || null,
        result: decisionsDoc(row.agendas) || null,
        story: row.story,
        detail: { meetingType: row.meetingType }, photoIds: row.photoIds, docUrl: row.docUrl,
      };
      await tx.insert(schema.activities).values({ ...report, minutesId, createdBy: access.tenantUser.id })
        .onConflictDoUpdate({ target: schema.activities.minutesId, set: { ...report, updatedAt: new Date() } });
    }
    return minutesId;
  });
  if (!savedId) return fail("Notulen sudah ditandatangani. Batalkan tanda tangan dulu untuk mengubah.");
  return { success: true, id: savedId };
}

/** Data rapat di Laporan Tahunan ikut terhapus (ON DELETE CASCADE). */
export async function deleteMinutes(slug: string, access: MinutesAccess, id: string): Promise<Result> {
  if (!access.canDelete) return fail("Anda tidak berhak menghapus notulensi.");
  if (!isUuid(id)) return fail("Notulen tidak ditemukan.");
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.meetingMinutes;
  const rows = await tdb.delete(t).where(eq(t.id, id)).returning({ id: t.id });
  return rows.length ? { success: true } : fail("Notulen tidak ditemukan.");
}

async function accountName(userId: string) {
  const [row] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1);
  return row?.name ?? "Notulis";
}
