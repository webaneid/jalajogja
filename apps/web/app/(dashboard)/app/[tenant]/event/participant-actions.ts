"use server";

// Aksi pengurus untuk memperbaiki keadaan dari layar: kembalikan, konfirmasi tanpa bayar, tambah peserta.
// Jalur admin boleh melewati kuota, tetapi hanya pemilik dan setelah diperingatkan.
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, isOwner } from "@/lib/permissions";
import { normalizePhone } from "@/lib/phone";
import { getTenantTimezone, todayInTz } from "@/lib/tenant-timezone.server";
import { generateEventRegNumber } from "@/lib/event-registration-sync.server";
import {
  EventFullError, findLinkedRegistrations, isEventFull, reopenInvoiceInTx, restoreRegistrationsInTx,
} from "@/lib/event-registration-lifecycle.server";

type Result = { success: true } | { success: false; error: string; code?: "full" };

const FULL_FOR_OTHERS = "Kuota atau kapasitas sudah penuh. Hanya pemilik organisasi yang bisa tetap memasukkan peserta.";
const FULL_ASK = "Kuota atau kapasitas sudah penuh. Tetap masukkan peserta ini?";

export async function restoreRegistrationAction(slug: string, registrationId: string, overQuota = false): Promise<Result> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "event")) return { success: false, error: "Akses ditolak." };

  const tenantDb = createTenantDb(slug);
  const { db, schema } = tenantDb;
  const today = todayInTz(await getTenantTimezone(tenantDb));
  const owner = isOwner(access.tenantUser);

  try {
    const eventId = await db.transaction(async (tx) => {
      const [reg] = await tx.select().from(schema.eventRegistrations)
        .where(sql`${schema.eventRegistrations.id} = ${registrationId} FOR UPDATE`).limit(1);
      if (!reg || reg.status !== "cancelled") return null;

      const sourceInvoiceId = (reg.customFields as { sourceInvoiceId?: string } | null)?.sourceInvoiceId ?? null;
      const [invoice] = await tx.select({ id: schema.invoices.id, status: schema.invoices.status }).from(schema.invoices)
        .where(sourceInvoiceId
          ? eq(schema.invoices.id, sourceInvoiceId)
          : and(eq(schema.invoices.sourceType, "event_registration"), eq(schema.invoices.sourceId, reg.id)))
        .limit(1);

      // Satu tagihan berisi beberapa tiket dibuka lagi → semua pesertanya kembali (tagihannya mencakup semuanya)
      const group = sourceInvoiceId && invoice?.status === "cancelled"
        ? (await findLinkedRegistrations(tx, schema, { id: sourceInvoiceId, sourceType: "cart", sourceId: null }))
            .filter((r) => r.status === "cancelled")
        : [reg];
      await restoreRegistrationsInTx(tx, schema, group, { today, invoicePaid: invoice?.status === "paid", allowOverQuota: owner && overQuota });
      if (invoice && invoice.status !== "paid") await reopenInvoiceInTx(tx, schema, invoice.id, today);
      return reg.eventId!;
    });
    if (!eventId) return { success: false, error: "Pendaftaran ini tidak dalam status dibatalkan." };
    revalidatePath(`/app/${slug}/event/acara/${eventId}`);
    return { success: true };
  } catch (err) {
    if (err instanceof EventFullError)
      return owner ? { success: false, error: FULL_ASK, code: "full" } : { success: false, error: FULL_FOR_OTHERS };
    console.error("[restoreRegistrationAction]", err);
    return { success: false, error: "Gagal mengembalikan pendaftaran." };
  }
}

/** Terima peserta tanpa pembayaran — TIDAK dicatat di keuangan. Hanya pemilik. */
export async function confirmWithoutPaymentAction(slug: string, registrationId: string): Promise<Result> {
  const access = await getTenantAccess(slug);
  if (!access || !isOwner(access.tenantUser))
    return { success: false, error: "Hanya pemilik organisasi yang bisa mengonfirmasi tanpa pembayaran." };

  const { db, schema } = createTenantDb(slug);
  const updated = await db.transaction(async (tx) => {
    const [reg] = await tx.select({ customFields: schema.eventRegistrations.customFields })
      .from(schema.eventRegistrations).where(eq(schema.eventRegistrations.id, registrationId)).limit(1);
    const sourceInvoiceId = (reg?.customFields as { sourceInvoiceId?: string } | null)?.sourceInvoiceId ?? null;
    // Kunci tagihannya dulu — jangan sampai digugurkan bersamaan
    await tx.select({ id: schema.invoices.id }).from(schema.invoices)
      .where(sourceInvoiceId
        ? sql`${schema.invoices.id} = ${sourceInvoiceId} FOR UPDATE`
        : sql`${schema.invoices.sourceType} = 'event_registration' and ${schema.invoices.sourceId} = ${registrationId} FOR UPDATE`);
    return tx.update(schema.eventRegistrations)
      .set({
        status: "confirmed", updatedAt: new Date(),
        customFields: sql`coalesce(${schema.eventRegistrations.customFields}, '{}'::jsonb) || '{"acceptedWithoutPayment": true}'::jsonb`,
      })
      .where(and(eq(schema.eventRegistrations.id, registrationId), eq(schema.eventRegistrations.status, "pending")))
      .returning({ eventId: schema.eventRegistrations.eventId });
  });
  if (!updated[0]) return { success: false, error: "Pendaftaran ini tidak sedang menunggu." };
  revalidatePath(`/app/${slug}/event/acara/${updated[0].eventId}`);
  return { success: true };
}

export async function addParticipantAction(
  slug: string,
  eventId: string,
  data: { ticketId: string; name: string; phone?: string; email?: string },
  overQuota = false,
): Promise<Result> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "event")) return { success: false, error: "Akses ditolak." };

  const name  = String(data.name ?? "").trim();
  const email = String(data.email ?? "").trim().toLowerCase() || null;
  if (!name || name.length > 150) return { success: false, error: "Nama peserta wajib diisi (maksimal 150 huruf)." };
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { success: false, error: "Format email tidak sah." };

  const tenantDb = createTenantDb(slug);
  const { db, schema } = tenantDb;
  const [ticket] = await db.select().from(schema.eventTickets)
    .where(and(eq(schema.eventTickets.id, data.ticketId), eq(schema.eventTickets.eventId, eventId))).limit(1);
  if (!ticket) return { success: false, error: "Tiket tidak ditemukan." };
  if (parseFloat(String(ticket.price)) > 0 && !isOwner(access.tenantUser))
    return { success: false, error: "Menambah peserta tiket berbayar tanpa tagihan hanya bisa oleh pemilik organisasi." };

  const today = todayInTz(await getTenantTimezone(tenantDb));
  const registrationNumber = await generateEventRegNumber(tenantDb);

  const result = await db.transaction(async (tx): Promise<Result> => {
    if (await isEventFull(tx, schema, eventId, ticket.id, today)) {
      if (!isOwner(access.tenantUser)) return { success: false, error: FULL_FOR_OTHERS };
      if (!overQuota) return { success: false, error: FULL_ASK, code: "full" };
    }
    await tx.insert(schema.eventRegistrations).values({
      registrationNumber, eventId, ticketId: ticket.id, attendeeName: name,
      attendeePhone: normalizePhone(data.phone), attendeeEmail: email,
      status: "confirmed", customFields: { addedByAdmin: true },
    });
    return { success: true };
  });

  if (result.success) revalidatePath(`/app/${slug}/event/acara/${eventId}`);
  return result;
}
