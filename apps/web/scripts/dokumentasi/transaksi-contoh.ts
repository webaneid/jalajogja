// Transaksi rekaan untuk gambar sisi pengurus. Susunan barisnya disalin dari pesanan yang dibuat lewat website.
import { eq, sql } from "drizzle-orm";
import { createTenantDb, db, members, recordIncome, upsertSettings } from "@jalajogja/db";
import { uploadFile, publicUrl } from "@/lib/minio";
import { SLUG } from "./organisasi-contoh";
import { fotoContoh } from "./konten-contoh";

const tanggal = (geser: number) => new Date(Date.now() + geser * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
const lalu = (hari: number) => new Date(Date.now() - hari * 86_400_000);

/** Akun yang dipakai jurnal otomatis, seperti setelah pengurus mengisinya di Keuangan → Akun. */
export async function isiAkunOtomatis() {
  const tc = createTenantDb(SLUG);
  const akun = Object.fromEntries((await tc.db.select({ id: tc.schema.accounts.id, code: tc.schema.accounts.code }).from(tc.schema.accounts)).map((a) => [a.code, a.id]));
  await upsertSettings(tc, "keuangan", { account_mappings: {
    cash_default: akun["1101"], bank_default: akun["1102"], income_manual: akun["4100"], income_toko: akun["4300"],
    income_donasi: akun["4200"], dana_titipan: akun["2201"], income_event: akun["4400"], expense_default: akun["5100"],
  } });
}

type Pesanan = { nomor: number; nama: string; hp: string; email?: string; jenis: "product" | "donation" | "ticket"; bayar: "pending" | "waiting_verification" | "paid"; umur?: number; kirim?: "pending" | "processing" | "packed" | "shipped"; jumlah?: number };

/** Satu tagihan berisi satu barang, dengan pembayaran dan pengiriman bila perlu. */
export async function buatPesanan(p: Pesanan) {
  const tc = createTenantDb(SLUG), { db: tdb, schema: s } = tc;
  const [barang] = p.jenis === "product" ? await tdb.select({ id: s.products.id, nama: s.products.name, harga: s.products.publicPrice }).from(s.products).where(eq(s.products.slug, "madu-hutan"))
    : p.jenis === "donation" ? (await tdb.select({ id: s.campaigns.id, nama: s.campaigns.title }).from(s.campaigns).where(eq(s.campaigns.slug, "beasiswa-santri"))).map((x) => ({ ...x, harga: "250000" }))
    : await tdb.select({ id: s.eventTickets.id, nama: s.eventTickets.name, harga: s.eventTickets.price, acara: s.eventTickets.eventId }).from(s.eventTickets).where(eq(s.eventTickets.name, "Tiket Umum"));
  const n = p.jumlah ?? 1, subtotal = Number(barang!.harga) * n, ongkir = p.jenis === "product" ? 12000 : 0, total = subtotal + ongkir, unik = 100 + p.nomor * 37;
  const nomor = String(p.nomor).padStart(5, "0"), bulan = tanggal(0).slice(0, 7).replace("-", "");
  const [anggota] = await db.select({ id: members.id }).from(members).where(eq(members.name, p.nama));
  const waktu = lalu(p.umur ?? 0);

  const daftar = p.jenis === "ticket" ? (await tdb.insert(s.eventRegistrations).values({
    registrationNumber: `EVT-${bulan}-${nomor}`, eventId: (barang as unknown as { acara: string }).acara, ticketId: barang!.id, memberId: anggota?.id, attendeeName: p.nama, attendeePhone: p.hp, attendeeEmail: p.email,
    status: p.bayar === "paid" ? "confirmed" : "pending", createdAt: waktu,
  }).returning({ id: s.eventRegistrations.id }))[0] : null;

  const [inv] = await tdb.insert(s.invoices).values({
    invoiceNumber: `620-INV-${bulan}-${nomor}`, sourceType: daftar ? "event_registration" : "cart", sourceId: daftar?.id, customerName: p.nama, customerPhone: p.hp, customerEmail: p.email, memberId: anggota?.id,
    subtotal: `${subtotal}`, shippingTotal: `${ongkir}`, total: `${total}`, paidAmount: p.bayar === "paid" ? `${total + unik}` : "0", uniqueCode: unik, status: p.bayar, dueDate: tanggal(3 - (p.umur ?? 0)), createdAt: waktu,
    ...(ongkir ? { shippingAddress: "Jl. Contoh No. 12, RT 01 RW 02", shippingCityId: 31591, shippingCityName: "CONDONG CATUR, DEPOK, SLEMAN, DI YOGYAKARTA, 55283", shippingRecipientName: p.nama, shippingRecipientPhone: p.hp } : {}),
  }).returning({ id: s.invoices.id });
  await tdb.insert(s.invoiceItems).values({ invoiceId: inv!.id, itemType: p.jenis, itemId: barang!.id, name: barang!.nama, unitPrice: barang!.harga!, quantity: n, total: `${subtotal}` });
  if (ongkir) await tdb.insert(s.invoiceShippingLines).values({
    invoiceId: inv!.id, sellerType: "tenant", sellerName: "Forum Contoh Nusantara", originCityId: 31517, originCityName: "SLEMAN, DI YOGYAKARTA", courier: "jne", service: "REG", serviceDesc: "Reguler", etd: "1-2 hari",
    weightGram: 700 * n, cost: `${ongkir}`, status: p.kirim ?? "pending",
  });
  if (p.bayar !== "pending") {
    const f = await fotoContoh("Bukti Transfer Contoh", "#334155", 800, 1000);
    const path = `general/bukti-${nomor}.png`;
    await uploadFile(SLUG, path, f.buffer, "image/png");
    const [bayar] = await tdb.insert(s.payments).values({
      number: `620-PAY-${bulan}-${nomor}`, sourceType: "invoice", sourceId: inv!.id, amount: `${total + unik}`, method: "transfer", bankAccountRef: "bank-contoh", status: p.bayar === "paid" ? "paid" : "submitted",
      transferDate: tanggal(-(p.umur ?? 0)), proofUrl: publicUrl(SLUG, path), submittedAt: waktu, memberId: anggota?.id, payerName: p.nama, payerPhone: p.hp, payerEmail: p.email, payerBank: "Bank Contoh", createdAt: waktu,
      ...(p.bayar === "paid" ? { confirmedAt: waktu } : {}),
    }).returning({ id: s.payments.id });
    await tdb.insert(s.invoicePayments).values({ invoiceId: inv!.id, paymentId: bayar!.id, amount: `${total + unik}` });
  }
  if (p.jenis === "donation" && p.bayar === "paid") await tdb.update(s.campaigns).set({ collectedAmount: sql`${s.campaigns.collectedAmount} + ${total}` }).where(eq(s.campaigns.id, barang!.id));
  if (p.bayar === "paid") {
    const akun = async (kode: string) => (await tdb.select({ id: s.accounts.id }).from(s.accounts).where(eq(s.accounts.code, kode)))[0]!.id;
    const [bendahara] = await tdb.select({ id: s.users.id }).from(s.users).where(eq(s.users.role, "bendahara"));
    await recordIncome(tc, { date: tanggal(-(p.umur ?? 0)), description: `Pembayaran 620-INV-${bulan}-${nomor} dari ${p.nama}`, referenceNumber: `620-JNL-${bulan}-${nomor}`, createdBy: bendahara!.id,
      amount: total + unik, cashAccountId: await akun("1102"), incomeAccountId: await akun(p.jenis === "product" ? "4300" : p.jenis === "donation" ? "2201" : "4400") });
  }
  return inv!.id;
}

/** Nomor urut dimulai setelah nomor rekaan, supaya tagihan baru dari aplikasi tidak bertabrakan. */
export async function lanjutkanNomor(terakhir: number) {
  const { db: tdb, schema: s } = createTenantDb(SLUG);
  const [year, month] = tanggal(0).split("-").map(Number);
  for (const type of ["invoice", "payment", "journal"] as const)
    await tdb.insert(s.financialSequences).values({ year: year!, month: month!, type, lastNumber: terakhir }).onConflictDoNothing();
}

const ORANG = [
  { nama: "Umar Hidayat", hp: "+6281200000012", email: "umar.hidayat@contoh.test" }, { nama: "Rina Kartika", hp: "+6281200000830", email: "rina.kartika@contoh.test" },
  { nama: "Khadijah Amalia", hp: "+6281200000011", email: "khadijah.amalia@contoh.test" }, { nama: "Hadi Santoso", hp: "+6281200000831", email: "hadi.santoso@contoh.test" },
];
/** Campuran transaksi yang cukup untuk semua halaman pengurus. Kuncinya = nomor tagihan. */
export async function isiTransaksi() {
  await isiAkunOtomatis();
  const r = [
    { jenis: "product", bayar: "waiting_verification", o: 0 }, { jenis: "product", bayar: "paid", kirim: "pending", o: 1, jumlah: 2, umur: 1 }, { jenis: "product", bayar: "paid", kirim: "packed", o: 2, umur: 2 },
    { jenis: "donation", bayar: "waiting_verification", o: 3 }, { jenis: "donation", bayar: "paid", o: 1, umur: 3 }, { jenis: "ticket", bayar: "waiting_verification", o: 1 },
    { jenis: "ticket", bayar: "paid", o: 2 }, { jenis: "product", bayar: "pending", o: 3, umur: 1 },
  ] as const;
  const id: string[] = [];
  for (const [i, { o, ...x }] of r.entries()) id.push(await buatPesanan({ ...x, ...ORANG[o]!, nomor: i + 1 }));
  await lanjutkanNomor(r.length);
  return id;
}
