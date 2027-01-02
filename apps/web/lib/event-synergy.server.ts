import "server-only";
// Event → kabar ke organisasi lain (pengumuman di tenant IKPM Pusat) dan → kegiatan Laporan Tahunan.
// docs/rencana-event-sinergi.md. PEMANGGIL wajib sudah memeriksa getTenantAccess.
import { and, eq, inArray, like, ne, sql } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import { PROGRAMS, hasReportModule, isUuid } from "@/lib/activities";
import { canAddressOrgs } from "@/lib/announcement-rules";
import { EMPTY_SYNERGY, type EventSynergy, type EventSynergyOptions } from "@/lib/event-synergy";
import { EVENT_SOURCE, encodeOrgSource, parseOrgSource } from "@/lib/org-audience";
import { canEdit } from "@/lib/permissions";
import type { TenantAccessResult } from "@/lib/tenant";
import { getTenantTimezone } from "@/lib/tenant-timezone.server";
import { waAppUrl } from "@/lib/wa-notify";

const DAY = 24 * 60 * 60 * 1000;
const LIVE = ["published", "completed"];

async function pusatSlug() {
  const [row] = await db.select({ slug: tenants.slug }).from(tenants)
    .where(and(eq(tenants.tenantType, "pusat"), eq(tenants.isActive, true))).orderBy(tenants.createdAt).limit(1);
  return row?.slug ?? null;
}

export async function eventSynergyOptions(access: TenantAccessResult): Promise<EventSynergyOptions> {
  const canShare = canEdit(access.tenantUser, "event") && canAddressOrgs(access.tenantUser) && !!(await pusatSlug());
  const canReport = canEdit(access.tenantUser, "event") && canEdit(access.tenantUser, "laporan")
    && hasReportModule(access.tenant.tenantType);
  const orgs = canShare
    ? (await db.select({ id: tenants.id, name: tenants.name, type: tenants.tenantType }).from(tenants)
        .where(and(eq(tenants.isActive, true), ne(tenants.id, access.tenant.id))).orderBy(tenants.name))
        .sort((a, b) => Number(b.type === "pusat") - Number(a.type === "pusat"))
        .map((o) => ({ value: o.id, label: o.name }))
    : [];
  return { canShare, canReport, orgs };
}

const linked = (eventId: string) => sql`detail->>'eventId' = ${eventId}`;

export async function loadEventSynergy(access: TenantAccessResult, eventId: string): Promise<EventSynergy> {
  const slug = access.tenant.slug;
  const out = structuredClone(EMPTY_SYNERGY);
  const from = await pusatSlug();
  if (from) {
    const { db: pdb, schema } = createTenantDb(from);
    const a = schema.announcements;
    const [row] = await pdb.select({ source: a.source }).from(a)
      .where(and(like(a.source, `${EVENT_SOURCE}%`), eq(a.sourceId, `${access.tenant.id}:${eventId}`))).limit(1);
    const t = parseOrgSource(row?.source);
    if (t) out.share = { all: t.target === "all", orgIds: t.target === "tenants" ? t.tenantIds : [] };
  }
  const { db: tdb, schema } = createTenantDb(slug);
  const [act] = await tdb.select().from(schema.activities).where(linked(eventId)).limit(1);
  if (act) out.report = { include: true, program: act.program, audience: act.detail.audienceCustom ?? "", expected: act.detail.expected ?? "" };
  return out;
}

const filled = (a: { result: string | null; story: string | null; photoIds: string[] }) => !!(a.result || a.story || a.photoIds.length);

async function saveShare(access: TenantAccessResult, eventId: string, share: EventSynergy["share"], expiresAt: Date | null, title: string) {
  const from = await pusatSlug();
  if (!from) return;
  const { db: pdb, schema } = createTenantDb(from);
  const a = schema.announcements;
  const sourceId = `${access.tenant.id}:${eventId}`;
  const source = share.all || share.orgIds?.length
    ? encodeOrgSource(EVENT_SOURCE, { target: share.all ? "all" : "tenants", tenantIds: share.orgIds })
    : null;
  // Sasaran berubah = kabar lama diganti (status baca ikut mulai lagi)
  await pdb.delete(a).where(and(
    like(a.source, `${EVENT_SOURCE}%`), eq(a.sourceId, sourceId), source ? ne(a.source, source) : undefined,
  ));
  if (!source) return;
  const fields = { title, expiresAt, status: "published" as const, audience: "members" as const };
  await pdb.insert(a).values({ ...fields, slug: `auto_event_${eventId}`, source, sourceId, publishedAt: new Date() })
    .onConflictDoUpdate({ target: [a.source, a.sourceId], targetWhere: sql`source IS NOT NULL`, set: { ...fields, updatedAt: new Date() } });
}

/** Mengembalikan catatan bila ada bagian yang tidak bisa diterapkan. */
export async function saveEventSynergy(access: TenantAccessResult, eventId: string, input: EventSynergy): Promise<string[]> {
  if (!isUuid(eventId)) return [];
  const slug = access.tenant.slug;
  const tc = createTenantDb(slug);
  const { db: tdb, schema } = tc;
  const [event] = await tdb.select().from(schema.events).where(eq(schema.events.id, eventId)).limit(1);
  if (!event) return [];
  const options = await eventSynergyOptions(access);
  const notes: string[] = [];

  if (options.canShare && input?.share) {
    const end = event.endsAt ?? event.startsAt;
    await saveShare(access, eventId, {
      all: input.share.all === true, orgIds: (Array.isArray(input.share.orgIds) ? input.share.orgIds : []).filter(isUuid),
    }, end ? new Date(end.getTime() + DAY) : null, event.title.slice(0, 200));
    if ((input.share.all || input.share.orgIds?.length) && !LIVE.includes(event.status))
      notes.push("Kabar ke organisasi lain baru terlihat setelah event dipublikasikan.");
  }

  if (!options.canReport || !input?.report) return notes;
  const t = schema.activities;
  const [current] = await tdb.select().from(t).where(linked(eventId)).limit(1);
  if (!input.report.include) {
    if (current && !filled(current)) await tdb.delete(t).where(eq(t.id, current.id));
    else if (current) notes.push("Kegiatan ini sudah diisi di Laporan Tahunan, jadi tidak dihapus. Hapus dari sana bila perlu.");
    return notes;
  }
  const program = PROGRAMS.find((p) => p.id === input.report.program)?.id;
  if (!program || !event.startsAt) {
    notes.push("Belum masuk Laporan Tahunan: pilih Program Pokok dan isi waktu event.");
    return notes;
  }
  const zone = await getTenantTimezone(tc);
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });
  const startDate = day(event.startsAt);
  const endDate = event.endsAt && day(event.endsAt) > startDate ? day(event.endsAt) : null;
  const custom = String(input.report.audience ?? "").trim().slice(0, 300);
  const expected = String(input.report.expected ?? "").trim().slice(0, 1000);
  const url = await waAppUrl(slug, `/agenda/${event.slug}`);
  const values = {
    program, title: event.title.slice(0, 200), startDate, endDate,
    location: (event.location?.trim() || (event.eventType === "online" ? "Daring" : "")).slice(0, 200) || null,
    audience: custom || (event.maxCapacity ? `Target ${event.maxCapacity} peserta` : null),
    detail: { ...current?.detail, eventId, expected, audienceCustom: custom },
    docUrl: !current?.docUrl || current.docUrl.includes("/agenda/") ? url : current.docUrl,
  };
  if (current) await tdb.update(t).set({ ...values, updatedAt: new Date() }).where(eq(t.id, current.id));
  else await tdb.insert(t).values({ ...values, kind: "kegiatan", createdBy: access.tenantUser.id });
  return notes;
}

/** Event dihapus: kabarnya hilang; baris laporan dihapus hanya bila belum diisi. */
export async function removeEventSynergy(access: TenantAccessResult, eventId: string) {
  await saveShare(access, eventId, { all: false, orgIds: [] }, null, "");
  const { db: tdb, schema } = createTenantDb(access.tenant.slug);
  const t = schema.activities;
  const [current] = await tdb.select().from(t).where(linked(eventId)).limit(1);
  if (current && !filled(current)) await tdb.delete(t).where(eq(t.id, current.id));
}

/** Event yang sedang dikabarkan; dibaca langsung dari pemiliknya sehingga draft/batal tidak tampil. */
export async function sharedEvents(sourceIds: string[]) {
  const pairs = sourceIds.map((s) => s.split(":")).filter((p) => isUuid(p[0]) && isUuid(p[1]));
  const out = new Map<string, { title: string; when: string; place: string; url: string; orgName: string }>();
  if (!pairs.length) return out;
  const orgs = await db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name }).from(tenants)
    .where(and(eq(tenants.isActive, true), inArray(tenants.id, [...new Set(pairs.map((p) => p[0]!))])));
  await Promise.all(orgs.map(async (org) => {
    const tc = createTenantDb(org.slug);
    const e = tc.schema.events;
    const rows = await tc.db.select().from(e)
      .where(and(inArray(e.id, pairs.filter((p) => p[0] === org.id).map((p) => p[1]!)), inArray(e.status, ["published", "completed"])));
    if (!rows.length) return;
    const zone = await getTenantTimezone(tc);
    for (const r of rows) {
      out.set(`${org.id}:${r.id}`, {
        title: r.title, orgName: org.name, url: await waAppUrl(org.slug, `/agenda/${r.slug}`),
        when: r.startsAt ? r.startsAt.toLocaleString("id-ID", { timeZone: zone, dateStyle: "full", timeStyle: "short" }) : "",
        place: r.location?.trim() || (r.eventType === "online" ? "Daring" : ""),
      });
    }
  }));
  return out;
}
