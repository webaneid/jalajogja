import "server-only";
// Kirim surat antar-organisasi (docs/rencana-surat-kirim-antar-organisasi.md).
// Penanda di kolom inter_tenant_to HANYA ditulis di sini: "dari:{slug}:{id}" (penerima), "ke:{slug},…" (pengirim).
// PEMANGGIL wajib sudah memeriksa izin.
import { randomUUID } from "crypto";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import type { TenantAccessResult } from "@/lib/tenant";
import { getSuratScope } from "@/lib/permissions";
import { activeUser } from "@/lib/tenant-user";
import { actorName, logLetter, nextSequence } from "@/lib/letter-access.server";
import { letterPdfKey } from "@/lib/letter-content.server";
import { deletePrivate, ensurePrivateBucket, getPrivate, uploadPrivate } from "@/lib/minio";
import { scanList, type LetterScan } from "@/lib/letter-scan";

const FROM = /^dari:([a-z0-9-]+):([0-9a-f-]{36})$/;
export const MAX_TARGETS = 100;

export const sentTo = (v: string | null | undefined): string[] =>
  v?.startsWith("ke:") ? v.slice(3).split(",").filter(Boolean) : [];
export const sentFrom = (v: string | null | undefined) => {
  const m = v?.match(FROM);
  return m ? { slug: m[1]!, letterId: m[2]! } : null;
};

const activeOrgs = () => db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name, type: tenants.tenantType })
  .from(tenants).where(eq(tenants.isActive, true)).orderBy(tenants.name);

export async function listSendTargets(selfSlug: string) {
  return (await activeOrgs()).filter((o) => o.slug !== selfSlug).map((o) => ({ value: o.id, label: o.name }));
}

/** Untuk kolom Kepada/Pengirim: IKPM Pusat di urutan pertama dan bisa dicari dengan "PP IKPM". */
export async function listRecipientOrgs(selfSlug: string) {
  return (await activeOrgs()).filter((o) => o.slug !== selfSlug)
    .sort((a, b) => Number(b.type === "pusat") - Number(a.type === "pusat"))
    .map((o) => ({ name: o.name, search: `${o.name} ${o.type === "pusat" ? "pp ikpm pimpinan pusat" : ""}`.toLowerCase() }));
}

export type Delivery = { slug: string; name: string; state: "pending" | "accepted" | "removed"; by: string | null; at: string | null };

/** Status per penerima, dibaca dari salinan di organisasi penerima. */
export async function listDeliveries(slug: string, letterId: string, marker: string | null): Promise<Delivery[]> {
  const targets = sentTo(marker);
  if (!targets.length) return [];
  const names = new Map((await activeOrgs()).map((o) => [o.slug, o.name]));
  return Promise.all(targets.map(async (to): Promise<Delivery> => {
    const base = { slug: to, name: names.get(to) ?? to, by: null, at: null };
    if (!names.has(to)) return { ...base, state: "removed" };
    const { db: tdb, schema } = createTenantDb(to);
    const [row] = await tdb.select({ id: schema.letters.id, status: schema.letters.interTenantStatus }).from(schema.letters)
      .where(eq(schema.letters.interTenantTo, `dari:${slug}:${letterId}`)).limit(1);
    if (!row) return { ...base, state: "removed" };
    if (row.status === "pending") return { ...base, state: "pending" };
    const [ev] = await tdb.select({ by: schema.letterEvents.actorName, at: schema.letterEvents.createdAt }).from(schema.letterEvents)
      .where(and(eq(schema.letterEvents.letterId, row.id), eq(schema.letterEvents.action, "Surat diterima")))
      .orderBy(asc(schema.letterEvents.createdAt)).limit(1);
    return { ...base, state: "accepted", by: ev?.by ?? null, at: ev?.at.toISOString() ?? null };
  }));
}

type Result = { success: true; message: string } | { success: false; error: string };

export async function deliverLetter(access: TenantAccessResult, slug: string, letterId: string, tenantIds: string[]): Promise<Result> {
  const targets = (await activeOrgs()).filter((o) => o.slug !== slug && tenantIds.includes(o.id)).slice(0, MAX_TARGETS);
  if (!targets.length) return { success: false, error: "Pilih minimal satu organisasi." };

  const source = createTenantDb(slug);
  const actor = await actorName(access);
  const sent: string[] = [], failed: string[] = [];

  // Baris surat pengirim dikunci: klik ganda tidak menghasilkan dua salinan
  const outcome = await source.db.transaction(async (tx): Promise<Result | null> => {
    const [letter] = await tx.select().from(source.schema.letters).where(eq(source.schema.letters.id, letterId)).for("update");
    if (!letter || letter.type !== "outgoing" || letter.isBulk) return { success: false, error: "Surat ini tidak bisa dikirim." };

    // Berkas: unggahan surat; kalau tidak ada, PDF yang dibuat aplikasi
    const files: { name: string; type: string; body: Buffer }[] = [];
    for (const s of scanList(letter.attachmentUrls, letterId)) {
      files.push({ name: s.name, type: s.type, body: await getPrivate(slug, s.key) });
    }
    if (!letter.isArchive && letter.pdfUrl) {
      const body = await getPrivate(slug, letterPdfKey(letterId)).catch(() => null);
      const name = (letter.letterNumber || letter.subject || "surat").replace(/[^A-Za-z0-9._ -]+/g, "-").slice(0, 80);
      if (body) files.unshift({ name: `${name}.pdf`, type: "application/pdf", body });
    }
    if (!files.length || (!letter.isArchive && files[0]!.type !== "application/pdf")) {
      return { success: false, error: letter.isArchive ? "Unggah berkas suratnya dulu." : "Buat PDF suratnya dulu." };
    }

    const [me] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
    const marker = `dari:${slug}:${letterId}`;
    const list = new Set(sentTo(letter.interTenantTo));

    for (const org of targets) {
      const newId = randomUUID();
      const uploaded: string[] = [];
      try {
        const dest = createTenantDb(org.slug);
        const [there] = await dest.db.select({ id: dest.schema.letters.id }).from(dest.schema.letters)
          .where(eq(dest.schema.letters.interTenantTo, marker)).limit(1);
        if (there) { list.add(org.slug); continue; }
        // created_by wajib: pemilik organisasi penerima, diganti orang yang menekan Terima
        const [user] = await dest.db.select({ id: dest.schema.users.id }).from(dest.schema.users).where(activeUser(dest.schema))
          .orderBy(desc(sql`${dest.schema.users.role} = 'owner'`)).limit(1);
        if (!user) { failed.push(`${org.name} (belum ada pengurus dashboard)`); continue; }

        await ensurePrivateBucket(org.slug);
        const scans: LetterScan[] = [];
        for (const f of files) {
          const key = `letters/scan/${newId}/${randomUUID()}.${f.type === "application/pdf" ? "pdf" : "jpg"}`;
          await uploadPrivate(org.slug, key, f.body, f.type);
          uploaded.push(key);
          scans.push({ key, name: f.name, size: f.body.length, type: f.type });
        }
        await dest.db.insert(dest.schema.letters).values({
          id: newId, type: "incoming", subject: letter.subject, body: letter.isArchive ? letter.body : null,
          sender: me?.name ?? slug, recipient: org.name, letterDate: letter.letterDate, letterNumber: letter.letterNumber,
          status: "sent", attachmentUrls: scans, interTenantTo: marker, interTenantStatus: "pending", createdBy: user.id,
        });
        await logLetter(dest, newId, `${actor} (${me?.name ?? slug})`, "Surat dikirim ke organisasi ini");
        list.add(org.slug);
        sent.push(org.name);
      } catch (e) {
        console.error("[deliverLetter]", org.slug, e);
        await Promise.all(uploaded.map((k) => deletePrivate(org.slug, k).catch(() => {})));
        failed.push(org.name);
      }
    }

    if (sent.length) {
      await tx.update(source.schema.letters)
        .set({ interTenantTo: `ke:${[...list].join(",")}`, interTenantStatus: "pending", status: "sent", updatedAt: new Date() })
        .where(eq(source.schema.letters.id, letterId));
    }
    return null;
  });
  if (outcome) return outcome;

  if (sent.length) await logLetter(source, letterId, actor, "Dikirim ke organisasi", sent.join(", "));
  const problem = failed.length ? ` Gagal: ${failed.join(", ")}.` : "";
  if (!sent.length) return { success: false, error: problem.trim() || "Organisasi itu sudah pernah dikirimi." };
  return { success: true, message: `Terkirim ke ${sent.join(", ")}.${problem}` };
}

export async function receiveLetter(access: TenantAccessResult, slug: string, letterId: string): Promise<Result> {
  const here = createTenantDb(slug);
  const t = here.schema.letters;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  // Satu pernyataan bersyarat: diterima hanya sekali
  const [row] = await here.db.update(t)
    .set({ interTenantStatus: "delivered", status: "received", receivedDate: today, createdBy: access.tenantUser.id, updatedAt: new Date() })
    .where(and(eq(t.id, letterId), eq(t.type, "incoming"), eq(t.interTenantStatus, "pending")))
    .returning({ marker: t.interTenantTo });
  if (!row) return { success: false, error: "Surat tidak ditemukan atau sudah diterima." };

  const agenda = `${String(await nextSequence(here, Number(today.slice(0, 4)), "incoming", "AGENDA")).padStart(3, "0")}/${today.slice(0, 4)}`;
  await here.db.update(t).set({ agendaNumber: agenda }).where(eq(t.id, letterId));
  const actor = await actorName(access);
  await logLetter(here, letterId, actor, "Surat diterima", agenda);

  // Kabari pengirim — hanya bila surat aslinya memang mencatat organisasi ini
  const from = sentFrom(row.marker);
  if (from) {
    try {
      const orgs = await activeOrgs();
      if (orgs.some((o) => o.slug === from.slug)) {
        const source = createTenantDb(from.slug);
        const [letter] = await source.db.select({ marker: source.schema.letters.interTenantTo }).from(source.schema.letters)
          .where(eq(source.schema.letters.id, from.letterId)).limit(1);
        if (letter && sentTo(letter.marker).includes(slug)) {
          await logLetter(source, from.letterId, `${actor} (${access.tenant.name})`, "Surat diterima", access.tenant.name);
          const all = await listDeliveries(from.slug, from.letterId, letter.marker);
          if (!all.some((d) => d.state === "pending")) {
            await source.db.update(source.schema.letters)
              .set({ interTenantStatus: "delivered", status: "received", updatedAt: new Date() })
              .where(and(eq(source.schema.letters.id, from.letterId), ne(source.schema.letters.status, "archived")));
          }
        }
      }
    } catch (e) {
      console.error("[receiveLetter] kabar ke pengirim", e);
    }
  }
  return { success: true, message: "Surat diterima." };
}

/** Surat masuk yang menunggu diterima — hanya bagi yang boleh melihat semua surat. */
export async function pendingLetters(access: TenantAccessResult, slug: string) {
  if (getSuratScope(access.tenantUser) !== "all") return [];
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.letters;
  return tdb.select({ id: t.id, subject: t.subject, sender: t.sender, createdAt: t.createdAt }).from(t)
    .where(and(eq(t.type, "incoming"), inArray(t.interTenantStatus, ["pending"]))).orderBy(desc(t.createdAt)).limit(20);
}
