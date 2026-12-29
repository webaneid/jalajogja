import "server-only";

// Periode kepengurusan (docs/rencana-pengurus-periode.md, ADR-0009).
// PEMANGGIL wajib sudah memeriksa izin. Semua query di schema tenant yang diberikan.
import { activeUser, grantUser, revokeUser } from "@/lib/tenant-user";
import { and, asc, desc, eq, inArray, ne, or, type SQL } from "drizzle-orm";
import { createTenantDb, db, members, tenants, getSetting, upsertSetting } from "@jalajogja/db";
import { activateStaff } from "@/lib/officer-staff.server";
import { isOfficerEligible } from "@/lib/officer-eligibility.server";
import { officerInDates, termInDates } from "@/lib/officer-dates";
import { termStatuses, todayWib } from "@/lib/term-dates";
import { PJ_CONFIG_KEY, PJ_MODULES, type OfficerNotificationConfig, type PjTarget } from "@/lib/pj-config";

type Tdb = ReturnType<typeof createTenantDb>;
export type AccessRole = "ketua" | "sekretaris" | "bendahara" | "custom" | "divisi";
export type Actor = { id: string; role: string; memberId: string | null; customRoleId: string | null };

export function listTerms({ db: tdb, schema }: Tdb) {
  return tdb.select().from(schema.officerTerms).orderBy(desc(schema.officerTerms.startDate), desc(schema.officerTerms.createdAt));
}

export async function getTerm({ db: tdb, schema }: Tdb, id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const [term] = await tdb.select().from(schema.officerTerms).where(eq(schema.officerTerms.id, id)).limit(1);
  return term ?? null;
}

/** Pengurus yang berlaku sekarang: aktif, di periode aktif, DAN hari ini dalam masa jabatannya. */
export function currentOfficer({ db: tdb, schema }: Tdb): SQL {
  return and(
    eq(schema.officers.isActive, true),
    officerInDates(schema),
    inArray(schema.officers.termId, tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms)
      .where(and(eq(schema.officerTerms.status, "active"), termInDates(schema)))),
  )!;
}

/** Pilihan penanda tangan/penerbit surat: pengurus sekarang + yang sudah tercantum di surat itu (riwayat). */
export function officerChoices(tenantDb: Tdb, letterIds: (string | null | undefined)[]): SQL {
  const { db: tdb, schema } = tenantDb;
  const ids = letterIds.filter((x): x is string => !!x);
  if (!ids.length) return currentOfficer(tenantDb);
  // Salinan surat massal memakai tanda tangan surat induknya
  const parents = tdb.select({ id: schema.letters.bulkParentId }).from(schema.letters).where(inArray(schema.letters.id, ids));
  return or(
    currentOfficer(tenantDb),
    inArray(schema.officers.id, tdb.select({ id: schema.letterSignatures.officerId }).from(schema.letterSignatures)
      .where(or(inArray(schema.letterSignatures.letterId, ids), inArray(schema.letterSignatures.letterId, parents)))),
    inArray(schema.officers.id, tdb.select({ id: schema.letters.issuerOfficerId }).from(schema.letters)
      .where(inArray(schema.letters.id, ids))),
  )!;
}

/** Statusnya ditentukan syncTerms dari tanggal; divisinya boleh disalin dari periode lain. */
export async function createTerm(tenantDb: Tdb, input: {
  name: string; startDate: string; endDate: string | null; copyFromId?: string | null;
}): Promise<string> {
  const { db: tdb, schema } = tenantDb;
  return tdb.transaction(async (tx) => {
    const [term] = await tx.insert(schema.officerTerms)
      .values({ name: input.name, startDate: input.startDate, endDate: input.endDate, status: "draft" })
      .returning({ id: schema.officerTerms.id });
    if (input.copyFromId) {
      const source = await tx.select().from(schema.divisions)
        .where(eq(schema.divisions.termId, input.copyFromId)).orderBy(asc(schema.divisions.sortOrder));
      const newId = new Map<string, string>();
      for (const d of source) {
        const [copy] = await tx.insert(schema.divisions).values({
          termId: term!.id, name: d.name, code: d.code, description: d.description, sortOrder: d.sortOrder, isActive: d.isActive, permissions: d.permissions,
        }).returning({ id: schema.divisions.id });
        newId.set(d.id, copy!.id);
      }
      for (const d of source) {
        const parentId = d.parentId && newId.get(d.parentId);
        if (parentId) await tx.update(schema.divisions).set({ parentId }).where(eq(schema.divisions.id, newId.get(d.id)!));
      }
    }
    return term!.id;
  });
}

/**
 * Samakan peran penugasan milik anggota ini (dipakai halaman Pengguna). Perubahan peran → periode aktif saja;
 * pencabutan → juga Draf, supaya aktivasi berikutnya tidak menghidupkan akses yang sudah dicabut.
 */
export async function mirrorRoleToActiveTerm(
  { db: tdb, schema }: Tdb, memberId: string | null, role: AccessRole | null, customRoleId: string | null,
) {
  if (!memberId) return;
  await tdb.update(schema.officers)
    .set({ accessRole: role, customRoleId: role === "custom" ? customRoleId : null, updatedAt: new Date() })
    .where(and(
      eq(schema.officers.memberId, memberId),
      inArray(schema.officers.termId, tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms)
        .where(role ? eq(schema.officerTerms.status, "active") : ne(schema.officerTerms.status, "closed"))),
    ));
}

export type GrantResult = "updated" | "granted" | "invited" | "removed" | "skipped";

/**
 * Terapkan peran penugasan ke akses dashboard (hanya periode aktif yang memanggil ini).
 * Owner dan diri sendiri tidak pernah diubah.
 */
export async function grantAccess(slug: string, p: {
  memberId: string; role: AccessRole | null; customRoleId: string | null; actor: Actor;
}): Promise<{ result: GrantResult; invite?: { url: string; phone: string | null; emailedTo?: string } }> {
  const { db: tdb, schema } = createTenantDb(slug);
  if (p.memberId === p.actor.memberId) return { result: "skipped" };

  if (p.role) {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
    if (!tenant || !(await isOfficerEligible(tenant, p.memberId))) return { result: "skipped" };
  }

  const [account] = await db.select({ authUserId: members.betterAuthUserId }).from(members)
    .where(eq(members.id, p.memberId)).limit(1);
  const [existing] = await tdb.select({ id: schema.users.id, role: schema.users.role }).from(schema.users)
    .where(and(activeUser(schema), account?.authUserId
      ? or(eq(schema.users.memberId, p.memberId), eq(schema.users.betterAuthUserId, account.authUserId))
      : eq(schema.users.memberId, p.memberId)))
    .limit(1);
  if (existing && (existing.role === "owner" || existing.id === p.actor.id)) return { result: "skipped" };

  if (!p.role) {
    await tdb.delete(schema.tenantInvites).where(eq(schema.tenantInvites.memberId, p.memberId));
    if (!existing) return { result: "skipped" };
    await revokeUser(tdb, schema, existing.id);
    return { result: "removed" };
  }
  const customRoleId = p.role === "custom" ? p.customRoleId : null;
  if (existing) {
    await tdb.update(schema.users).set({ role: p.role, customRoleId, memberId: p.memberId, updatedAt: new Date() }).where(eq(schema.users.id, existing.id));
    return { result: "updated" };
  }
  if (account?.authUserId) {
    const createdId = await grantUser(tdb, schema, { betterAuthUserId: account.authUserId, memberId: p.memberId, role: p.role, customRoleId });
    if (!createdId) return { result: "skipped" };
    await tdb.update(schema.officers).set({ userId: createdId }).where(eq(schema.officers.memberId, p.memberId));
    return { result: "granted" };
  }
  // Belum punya akun → undangan; diterima setelah anggota mengklaim akunnya
  const { createOfficerInvite } = await import("@/lib/officer-invite.server");
  const invite = await createOfficerInvite({
    slug, memberId: p.memberId, role: p.role, customRoleId, createdBy: p.actor.id, deliveryMethod: "manual",
  });
  return { result: "invited", invite };
}

/** Target PJ menunjuk id pengurus/divisi periode lama → pindahkan ke orang/nama divisi yang sama di periode baru. */
async function remapPjTargets(tenantDb: Tdb, termId: string) {
  const { db: tdb, schema } = tenantDb;
  const config = await getSetting<OfficerNotificationConfig>(tenantDb, PJ_CONFIG_KEY, "notif");
  if (!config) return;

  const [officers, divisions] = await Promise.all([
    tdb.select({ id: schema.officers.id, memberId: schema.officers.memberId, termId: schema.officers.termId }).from(schema.officers),
    tdb.select({ id: schema.divisions.id, name: schema.divisions.name, termId: schema.divisions.termId }).from(schema.divisions),
  ]);
  const remap = (t: PjTarget): PjTarget => {
    if (t.type === "officer") {
      const memberId = officers.find((o) => o.id === t.officerId)?.memberId;
      const next = officers.find((o) => o.termId === termId && o.memberId === memberId);
      return next ? { type: "officer", officerId: next.id } : t;
    }
    if (t.type === "division") {
      const name = divisions.find((d) => d.id === t.divisionId)?.name.trim().toLowerCase();
      const next = divisions.find((d) => d.termId === termId && d.name.trim().toLowerCase() === name);
      return next ? { type: "division", divisionId: next.id } : t;
    }
    return t;
  };
  for (const mod of PJ_MODULES) {
    const m = config[mod];
    if (!m) continue;
    m.targets = m.targets.map(remap);
    if (m.backup) m.backup = remap(m.backup);
  }
  await upsertSetting(tenantDb, PJ_CONFIG_KEY, "notif", config);
}

/** Terapkan peran penugasan periode yang baru berlaku: akses, undangan, staf, dan penerima notifikasi PJ. */
async function applyTerm(slug: string, termId: string): Promise<void> {
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  // Dijalankan sistem; undangan dicatat atas nama owner. Owner sendiri tidak pernah diubah.
  const [owner] = await tdb.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, "owner")).limit(1);
  const actor: Actor = { id: owner?.id ?? "", role: "system", memberId: null, customRoleId: null };

  const rows = await tdb.select().from(schema.officers)
    .where(and(eq(schema.officers.termId, termId), eq(schema.officers.isActive, true), officerInDates(schema)));
  const done = new Set<string>();
  for (const o of rows) {
    if (!o.accessRole || done.has(o.memberId)) continue;
    done.add(o.memberId);
    try {
      await grantAccess(slug, { memberId: o.memberId, role: o.accessRole, customRoleId: o.customRoleId, actor });
    } catch (e) {
      console.error("[applyTerm] akses gagal diterapkan:", e instanceof Error ? e.message : "unknown");
    }
  }
  await remapPjTargets(tenantDb, termId);
  if (owner) await activateStaff(slug, termId, owner.id);
}

/**
 * Selaraskan status periode dengan tanggal (ADR-0015). Mengembalikan id periode yang BARU berlaku.
 * Hanya permintaan yang benar-benar mengubah status yang menjalankan penerapan.
 */
export async function syncTerms(slug: string, day = todayWib()): Promise<string | null> {
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.officerTerms;
  const changes = (rows: (typeof t.$inferSelect)[]) => {
    const target = termStatuses(rows, day);
    return rows.filter((r) => r.status !== target.get(r.id)).map((r) => ({ id: r.id, status: target.get(r.id)! }));
  };
  if (!changes(await tdb.select().from(t)).length) return null;

  const activated = await tdb.transaction(async (tx) => {
    // Yang berhenti berlaku lebih dulu, supaya batas "satu periode aktif" tidak bentrok
    const list = changes(await tx.select().from(t).for("update")).sort((a, b) => Number(a.status === "active") - Number(b.status === "active"));
    for (const c of list) await tx.update(t).set({ status: c.status, updatedAt: new Date() }).where(eq(t.id, c.id));
    return list.find((c) => c.status === "active")?.id ?? null;
  });
  if (activated) {
    try { await applyTerm(slug, activated); }
    catch (e) { console.error("[syncTerms] penerapan gagal:", e instanceof Error ? e.message : "unknown"); }
  }
  return activated;
}

/** Peringatan bila tidak ada periode yang berlaku, atau habis dalam 30 hari. */
export async function termEndingWarning({ db: tdb, schema }: Tdb): Promise<string | null> {
  const terms = await tdb.select({ name: schema.officerTerms.name, end: schema.officerTerms.endDate, status: schema.officerTerms.status })
    .from(schema.officerTerms);
  const term = terms.find((t) => t.status === "active");
  if (!term) return terms.length ? "Tidak ada periode kepengurusan yang berlaku hari ini. Periksa tanggalnya di Pengurus → Periode." : null;
  if (!term.end) return null;
  const days = Math.round((Date.parse(term.end) - Date.parse(todayWib())) / 86_400_000);
  if (days > 30) return null;
  return `Masa "${term.name}" berakhir ${days <= 0 ? "hari ini" : `dalam ${days} hari`}. Siapkan periode berikutnya.`;
}
