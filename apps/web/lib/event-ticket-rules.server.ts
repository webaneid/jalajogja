import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";

// SATU aturan penjualan tiket untuk jalur PUBLIK (daftar langsung, keranjang, checkout).
// Jalur admin sengaja tidak memakai ini — admin boleh menambah peserta di luar kuota.
type TenantDb = ReturnType<typeof createTenantDb>;
type Reader = Pick<TenantDb["db"], "select">;

export class TicketSaleError extends Error {}

/**
 * Kursi terpakai = pendaftaran yang tidak batal + tiket di tagihan belum lunas yang belum lewat jatuh tempo
 * dan belum punya baris pendaftaran. Tanpa `ticketId` = seluruh event.
 */
export async function countSeats(
  db: Reader,
  schema: TenantDb["schema"],
  opts: { eventId: string; ticketId?: string; today: string },
): Promise<number> {
  const [regs] = await db.select({ n: sql<number>`count(*)` }).from(schema.eventRegistrations)
    .where(and(
      opts.ticketId ? eq(schema.eventRegistrations.ticketId, opts.ticketId) : eq(schema.eventRegistrations.eventId, opts.eventId),
      sql`${schema.eventRegistrations.status} != 'cancelled'`,
    ));
  const [pending] = await db.select({ n: sql<number>`coalesce(sum(${schema.invoiceItems.quantity}), 0)` })
    .from(schema.invoiceItems)
    .innerJoin(schema.invoices, eq(schema.invoices.id, schema.invoiceItems.invoiceId))
    .innerJoin(schema.eventTickets, eq(schema.eventTickets.id, schema.invoiceItems.itemId))
    .where(and(
      eq(schema.invoiceItems.itemType, "ticket"),
      opts.ticketId ? eq(schema.eventTickets.id, opts.ticketId) : eq(schema.eventTickets.eventId, opts.eventId),
      sql`${schema.invoices.sourceType} != 'event_registration'`,
      sql`(${schema.invoices.status} in ('waiting_verification','partial')
        or (${schema.invoices.status} in ('pending','overdue') and coalesce(${schema.invoices.dueDate} >= ${opts.today}, true)))`,
      sql`not exists (select 1 from ${schema.eventRegistrations} r where r.custom_fields->>'sourceInvoiceId' = ${schema.invoices.id}::text)`,
    ));
  return Number(regs.n) + Number(pending.n);
}

export async function assertTicketOnSale(
  db: Reader,
  schema: TenantDb["schema"],
  opts: {
    ticketId: string;
    eventId?: string;
    today: string;          // tanggal hari ini di zona waktu tenant (YYYY-MM-DD)
    lock?: boolean;         // wajib true di dalam transaksi yang menulis — mengunci baris event
    seatsInRequest?: number; // kursi event yang sama yang sudah dihitung pada checkout ini
  },
) {
  const [ticket] = await db.select().from(schema.eventTickets)
    .where(eq(schema.eventTickets.id, opts.ticketId)).limit(1);
  if (!ticket || !ticket.isActive || !ticket.eventId || (opts.eventId && ticket.eventId !== opts.eventId))
    throw new TicketSaleError("Tiket tidak ditemukan atau tidak aktif.");

  const [event] = await db.select().from(schema.events)
    .where(opts.lock ? sql`${schema.events.id} = ${ticket.eventId} FOR UPDATE` : eq(schema.events.id, ticket.eventId))
    .limit(1);
  if (!event || event.status !== "published")
    throw new TicketSaleError("Event tidak ditemukan atau sudah tidak tersedia.");

  const now = new Date();
  if (ticket.saleStartsAt && now < ticket.saleStartsAt) throw new TicketSaleError("Penjualan tiket belum dimulai.");
  if (ticket.saleEndsAt && now > ticket.saleEndsAt) throw new TicketSaleError("Penjualan tiket sudah berakhir.");

  const used = (byEvent: boolean) =>
    countSeats(db, schema, { eventId: event.id, ticketId: byEvent ? undefined : ticket.id, today: opts.today });

  if (ticket.quota != null && (await used(false)) >= ticket.quota)
    throw new TicketSaleError("Kuota tiket sudah habis.");
  if (event.maxCapacity != null && (await used(true)) + (opts.seatsInRequest ?? 0) >= event.maxCapacity)
    throw new TicketSaleError("Kapasitas event sudah penuh.");

  return { event, ticket };
}
