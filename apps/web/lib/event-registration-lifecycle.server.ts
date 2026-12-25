import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantTimezone, todayInTz } from "@/lib/tenant-timezone.server";
import { countSeats } from "@/lib/event-ticket-rules.server";
import { createEventRegistrationsFromInvoiceTickets, type TenantTx } from "@/lib/event-registration-sync.server";

// Siklus tagihan tiket ↔ pendaftaran: batal, buka kembali, dan gugur karena lewat jatuh tempo.
type TenantDb = ReturnType<typeof createTenantDb>;
type Schema = TenantDb["schema"];

// Aturan gugur TIDAK berlaku surut: tagihan lama (mis. dibayar tunai tapi tak dicatat) tidak boleh batal massal.
const LAPSE_APPLIES_FROM = new Date("2026-12-26T00:00:00+07:00");

/** Pendaftaran yang terikat ke tagihan: alur daftar langsung (sourceId) atau tiket keranjang (sourceInvoiceId). */
const linkedRegistrations = (schema: Schema, invoice: { id: string; sourceType: string; sourceId: string | null }) =>
  invoice.sourceType === "event_registration" && invoice.sourceId
    ? eq(schema.eventRegistrations.id, invoice.sourceId)
    : sql`${schema.eventRegistrations.customFields}->>'sourceInvoiceId' = ${invoice.id}`;

/**
 * Batalkan tagihan yang SUDAH DIKUNCI + dipastikan belum ada uangnya oleh pemanggil.
 * Kuota voucher dikembalikan dan pendaftaran yang terikat ikut batal (kecuali sudah hadir).
 */
export async function cancelInvoiceInTx(
  tx: TenantTx,
  schema: Schema,
  invoice: { id: string; sourceType: string; sourceId: string | null; voucherId: string | null },
  reason: string | null,
) {
  await tx.update(schema.invoices)
    .set({ status: "cancelled", notes: reason, updatedAt: new Date() })
    .where(eq(schema.invoices.id, invoice.id));

  // usedCount tidak pernah minus; redemption ditandai cancelledAt (jejak audit tetap ada)
  if (invoice.voucherId) {
    await tx.update(schema.vouchers)
      .set({ usedCount: sql`GREATEST(${schema.vouchers.usedCount} - 1, 0)`, updatedAt: new Date() })
      .where(eq(schema.vouchers.id, invoice.voucherId));
    await tx.update(schema.voucherRedemptions)
      .set({ cancelledAt: new Date() })
      .where(and(
        eq(schema.voucherRedemptions.voucherId, invoice.voucherId),
        eq(schema.voucherRedemptions.invoiceId, invoice.id),
        sql`${schema.voucherRedemptions.cancelledAt} IS NULL`,
      ));
  }

  await tx.update(schema.eventRegistrations)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(
      linkedRegistrations(schema, invoice), inArray(schema.eventRegistrations.status, ["pending", "confirmed"]),
      // Yang sudah diterima pemilik tanpa pembayaran tidak ikut batal bersama tagihannya
      sql`coalesce(${schema.eventRegistrations.customFields}->>'acceptedWithoutPayment', '') = ''`,
    ));
}

/** Buka lagi tagihan yang batal (pemulihan pendaftaran): jatuh tempo baru 3 hari, voucher dihitung lagi. */
export async function reopenInvoiceInTx(tx: TenantTx, schema: Schema, invoiceId: string, today: string) {
  const [inv] = await tx.select().from(schema.invoices)
    .where(sql`${schema.invoices.id} = ${invoiceId} FOR UPDATE`).limit(1);
  if (!inv || inv.status !== "cancelled") return;
  const due = new Date(`${today}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + 3);
  await tx.update(schema.invoices)
    .set({ status: "pending", dueDate: due.toISOString().slice(0, 10), updatedAt: new Date() })
    .where(eq(schema.invoices.id, inv.id));
  await recountVoucherInTx(tx, schema, inv);
}

/** Tagihan hidup lagi → pemakaian voucher dihitung lagi. */
export async function recountVoucherInTx(tx: TenantTx, schema: Schema, invoice: { id: string; voucherId: string | null }) {
  if (!invoice.voucherId) return;
  await tx.update(schema.vouchers)
    .set({ usedCount: sql`${schema.vouchers.usedCount} + 1`, updatedAt: new Date() })
    .where(eq(schema.vouchers.id, invoice.voucherId));
  await tx.update(schema.voucherRedemptions).set({ cancelledAt: null })
    .where(and(eq(schema.voucherRedemptions.voucherId, invoice.voucherId), eq(schema.voucherRedemptions.invoiceId, invoice.id)));
}

export class EventFullError extends Error {}

/** Sesudah tagihan dihidupkan lagi (kursinya sudah ikut terhitung): apakah jadi melebihi batas? */
export async function isEventOver(tx: TenantTx, schema: Schema, eventId: string, ticketId: string, today: string) {
  return isEventFull(tx, schema, eventId, ticketId, today, 1);
}

/** Kunci baris event, lalu periksa apakah masih ada kursi. */
export async function isEventFull(tx: TenantTx, schema: Schema, eventId: string, ticketId: string | null, today: string, own = 0) {
  const [event] = await tx.select({ max: schema.events.maxCapacity }).from(schema.events)
    .where(sql`${schema.events.id} = ${eventId} FOR UPDATE`).limit(1);
  const [ticket] = ticketId
    ? await tx.select({ quota: schema.eventTickets.quota }).from(schema.eventTickets).where(eq(schema.eventTickets.id, ticketId)).limit(1)
    : [];
  if (ticket?.quota != null && (await countSeats(tx, schema, { eventId, ticketId: ticketId!, today })) >= ticket.quota + own) return true;
  return event?.max != null && (await countSeats(tx, schema, { eventId, today })) >= event.max + own;
}

/**
 * Hidupkan lagi pendaftaran yang batal. Gratis / tagihan lunas → dikonfirmasi, selain itu menunggu bayar.
 * `allowOverQuota = false` → melempar EventFullError (transaksi dibatalkan seluruhnya).
 */
export async function restoreRegistrationsInTx(
  tx: TenantTx,
  schema: Schema,
  regs: { id: string; eventId: string | null; ticketId: string | null; customFields: unknown }[],
  opts: { today: string; invoicePaid: boolean; allowOverQuota: boolean },
) {
  for (const reg of regs) {
    if (!opts.allowOverQuota && (await isEventFull(tx, schema, reg.eventId!, reg.ticketId, opts.today))) throw new EventFullError();
    const fields = { ...((reg.customFields ?? {}) as Record<string, unknown>) };
    delete fields.lapsedAt;
    delete fields.acceptedWithoutPayment;
    const [ticket] = reg.ticketId
      ? await tx.select({ price: schema.eventTickets.price }).from(schema.eventTickets).where(eq(schema.eventTickets.id, reg.ticketId)).limit(1)
      : [];
    const settled = opts.invoicePaid || parseFloat(String(ticket?.price ?? 0)) <= 0;
    if (!settled && fields.sourceInvoiceId) fields.awaitingPayment = true;
    await tx.update(schema.eventRegistrations)
      .set({ status: settled ? "confirmed" : "pending", customFields: fields, updatedAt: new Date() })
      .where(eq(schema.eventRegistrations.id, reg.id));
  }
}

/** Pendaftaran yang terikat tagihan, untuk dipakai modul Billing. */
export async function findLinkedRegistrations(
  tx: TenantTx, schema: Schema, invoice: { id: string; sourceType: string; sourceId: string | null },
) {
  return tx.select().from(schema.eventRegistrations).where(linkedRegistrations(schema, invoice));
}

/**
 * Gugurkan tagihan KHUSUS tiket yang lewat jatuh tempo tanpa uang/bukti sama sekali.
 * Dipanggil saat halaman/aksi terkait dibuka (tanpa crontab baru) — kegagalan tidak boleh merusak halaman.
 */
export async function lapseUnpaidTicketInvoices(slug: string): Promise<number> {
  try {
    const tenantDb = createTenantDb(slug);
    const { db, schema } = tenantDb;
    const today = todayInTz(await getTenantTimezone(tenantDb));
    const i = schema.invoices;
    const eligible = and(
      inArray(i.status, ["pending", "overdue"]),
      // Tagihan buatan pengurus (mis. akan dibayar di lokasi) tidak digugurkan otomatis
      inArray(i.sourceType, ["cart", "event_registration"]),
      // Bukti baru ditolak → pembeli diberi 3 hari untuk unggah ulang (uangnya mungkin sudah ditransfer)
      sql`not exists (select 1 from ${schema.payments} p where p.status = 'rejected' and p.updated_at > now() - interval '3 days'
        and ((p.source_type = 'invoice' and p.source_id = ${i.id}) or (p.source_type = 'event_registration' and p.source_id = ${i.sourceId})))`,
      sql`${i.dueDate} < ${today}`,
      sql`${i.paidAmount} = 0`,
      sql`${i.installmentPlanId} is null`,
      sql`${i.createdAt} >= ${LAPSE_APPLIES_FROM.toISOString()}`,
      sql`exists (select 1 from ${schema.invoiceItems} it where it.invoice_id = ${i.id} and it.item_type = 'ticket')`,
      sql`not exists (select 1 from ${schema.invoiceItems} it where it.invoice_id = ${i.id} and it.item_type <> 'ticket')`,
      sql`not exists (select 1 from ${schema.payments} p where p.status in ('submitted','paid')
        and ((p.source_type = 'invoice' and p.source_id = ${i.id}) or (p.source_type = 'event_registration' and p.source_id = ${i.sourceId})))`,
      // Sudah dikonfirmasi manual oleh pemilik → jangan digugurkan
      sql`not exists (select 1 from ${schema.eventRegistrations} r where r.status in ('confirmed','attended')
        and ((${i.sourceType} = 'event_registration' and r.id = ${i.sourceId}) or r.custom_fields->>'sourceInvoiceId' = ${i.id}::text))`,
    );

    const candidates = await db.select({ id: i.id }).from(i).where(eligible).limit(100);
    let lapsed = 0;
    for (const { id } of candidates) {
      await db.transaction(async (tx) => {
        const [inv] = await tx.select().from(i).where(sql`${i.id} = ${id} FOR UPDATE SKIP LOCKED`).limit(1);
        const [still] = await tx.select({ id: i.id }).from(i).where(and(eq(i.id, id), eligible)).limit(1);
        if (!inv || !still) return;

        // Tiket keranjang belum punya baris pendaftaran — buat dulu supaya tampil "Gugur" dan bisa dikembalikan
        if (inv.sourceType !== "event_registration") {
          await createEventRegistrationsFromInvoiceTickets(tx, tenantDb, inv.id, inv.memberId, inv.profileId);
        }
        await cancelInvoiceInTx(tx, schema, inv, "Gugur: tidak dibayar sampai jatuh tempo");
        const mark = JSON.stringify({ lapsedAt: today, ...(inv.sourceType !== "event_registration" ? { awaitingPayment: true } : {}) });
        await tx.update(schema.eventRegistrations)
          .set({ customFields: sql`coalesce(${schema.eventRegistrations.customFields}, '{}'::jsonb) || ${mark}::jsonb` })
          .where(and(linkedRegistrations(schema, inv), eq(schema.eventRegistrations.status, "cancelled")));
        lapsed++;
      });
    }
    return lapsed;
  } catch (err) {
    console.error("[lapseUnpaidTicketInvoices]", err);
    return 0;
  }
}
