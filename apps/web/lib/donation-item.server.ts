import { and, eq } from "drizzle-orm";
import { getSettings, type TenantDb } from "@jalajogja/db";
import { campaignPeriodError, donationAmountError } from "@/lib/donation-rules";
import { isUuid } from "@/lib/address-book";

const ANIMAL_LABEL: Record<string, string> = { domba: "Domba", kambing: "Kambing", sapi: "Sapi" };

export type DonationItemInput = { campaignId: string | null | undefined; amount: number; notes: string | null | undefined };
export type DonationItem =
  // unitPrice = yang dibayar; fee = bagian biaya sembelih di dalamnya (pendapatan, bukan donasi)
  | { ok: true; campaignId: string; name: string; unitPrice: number; fee: number; notes: string | null; animalId?: string }
  | { ok: false; error: string };

/**
 * SATU-SATUNYA aturan item donasi dari publik (keranjang dan checkout). Nama dan harga ditentukan server;
 * klien hanya memilih campaign, nominal (donasi biasa) atau hewan + atas nama (qurban).
 * Di dalam transaksi, berikan `{ ...tenantDb, db: tx }` — jangan minta koneksi kedua.
 */
export async function resolveDonationItem(tenantDb: TenantDb, input: DonationItemInput): Promise<DonationItem> {
  const { db, schema } = tenantDb;
  if (!input.campaignId || !isUuid(input.campaignId)) return { ok: false, error: "Campaign tidak ditemukan." };
  const [campaign] = await db.select({
    id: schema.campaigns.id, title: schema.campaigns.title, status: schema.campaigns.status,
    campaignType: schema.campaigns.campaignType, defaultAmount: schema.campaigns.defaultAmount,
    startsAt: schema.campaigns.startsAt, endsAt: schema.campaigns.endsAt,
  }).from(schema.campaigns).where(eq(schema.campaigns.id, input.campaignId)).limit(1);
  if (!campaign || campaign.status !== "active") return { ok: false, error: "Campaign ini tidak sedang menerima donasi." };
  const period = campaignPeriodError(campaign);
  if (period) return { ok: false, error: period };

  if (campaign.campaignType === "qurban") {
    const atasNama = /Atas nama:\s*([^;]*)/.exec(input.notes ?? "")?.[1]?.trim().slice(0, 150) ?? "";
    const animalId = /animalId:\s*([0-9a-f-]{36})/i.exec(input.notes ?? "")?.[1] ?? "";
    if (!atasNama || !isUuid(animalId)) return { ok: false, error: "Pilih hewan dan isi atas nama di halaman campaign qurban." };
    const [animal] = await db.select().from(schema.qurbanAnimals)
      .where(and(eq(schema.qurbanAnimals.id, animalId), eq(schema.qurbanAnimals.campaignId, campaign.id), eq(schema.qurbanAnimals.isActive, true)))
      .limit(1);
    if (!animal) return { ok: false, error: "Hewan qurban ini sudah tidak tersedia." };
    const config = (await getSettings(tenantDb, "donasi")).qurban_config as
      { slaughter_fees?: Record<string, number> } | undefined;
    const price = parseFloat(String(animal.price));
    const fee = Number(config?.slaughter_fees?.[animal.animalType] ?? 0);
    const unitPrice = (animal.split ? Math.ceil(price / animal.split) : Math.ceil(price)) + fee;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isInteger(fee) || fee < 0) return { ok: false, error: "Harga hewan belum diatur pengurus." };
    return {
      ok: true, campaignId: campaign.id, unitPrice, fee,
      name: `Qurban ${ANIMAL_LABEL[animal.animalType] ?? animal.animalType} — ${campaign.title}`,
      notes: `Atas nama: ${atasNama}; animalId: ${animal.id}`,
      animalId: animal.id,
    };
  }

  const amountError = donationAmountError(input.amount);
  if (amountError) return { ok: false, error: amountError };
  const fixed = campaign.defaultAmount ? parseFloat(String(campaign.defaultAmount)) : null;
  if (fixed != null && input.amount !== fixed)
    return { ok: false, error: `Nominal donasi campaign ini tetap Rp ${fixed.toLocaleString("id-ID")}.` };
  return {
    ok: true, campaignId: campaign.id, name: campaign.title, unitPrice: input.amount, fee: 0,
    notes: input.notes === "Anonim" ? "Anonim" : null,
  };
}
