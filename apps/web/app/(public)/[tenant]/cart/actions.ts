"use server";

import { lapseUnpaidTicketInvoices } from "@/lib/event-registration-lifecycle.server";
import { eventPlace } from "@/lib/event-place";
import { parseTicketAttendee } from "@/lib/event-custom-form";
import { assertTicketOnSale, TicketSaleError } from "@/lib/event-ticket-rules.server";
import { validateLineCouriers } from "@/lib/producer-couriers";
import { verifyShippingLines, cartFingerprint } from "@/lib/shipping-verify.server";
import { resolveDonationItem } from "@/lib/donation-item.server";
import { resolveAddressOwner, getAddress } from "@/lib/address-book.server";
import { isUuid } from "@/lib/address-book";
import { loadProducerCouriers, loadTenantCouriers } from "@/lib/producer-couriers.server";
import { cookies, headers } from "next/headers";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { isWaOtpAvailable, isEmailOtpSendable } from "@/lib/checkout-otp-channel.server";
import { isTenantMember } from "@/lib/tenant-membership.server";
import { checkGeneralRegistrationEligibility } from "@/lib/member-eligibility";
import { eq, and, or, inArray, sql, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, resolveIdentity, resolveCheckoutContact, verification, generateUniqueCode, generateInstallmentScheduleCode, settleInstallmentSchedules } from "@jalajogja/db";
import { createTenantDb, generateFinancialNumber, getSettings } from "@jalajogja/db";
import {
  findVoucherByCode, countCustomerRedemptions, computeVoucherDiscount, resolveProductCartItem, loadProducerSharePercents,
  type VoucherApplicationResult, type ResolvedCartItemForVoucher,
} from "@jalajogja/db";
import {
  checkStockAvailability, decrementStockForInvoiceItems, type StockLineItem,
} from "@jalajogja/db";
import { tenants } from "@jalajogja/db";
import { normalizePhone } from "@/lib/phone";
import { getTokoSettings } from "@/lib/toko-settings";
import { resolveLineProducers } from "@/lib/shipment-producers";
import { loadDefaultWarehouses } from "@/lib/producer-warehouse.server";
import { isSafeExternalUrl } from "@/lib/safe-url";
import { auth } from "@/lib/auth";
import { resolveViewerTier } from "@/lib/session-type.server";
import { notifyWa, waAppUrl, waRupiah } from "@/lib/wa-notify";
import { getTenantTimezone, anchorTodayUtc, todayInTz, formatInTz, tzLabel } from "@/lib/tenant-timezone.server";
import { createEventRegistrationsFromInvoiceTickets } from "@/lib/event-registration-sync.server";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string; code?: "otp_required" | "address_not_found" };

export type CartItemType = "product" | "ticket" | "donation" | "custom";

export type CartItemInput = {
  itemType:    CartItemType;
  itemId?:     string;
  name:        string;
  unitPrice:   number;
  quantity?:   number;
  notes?:      string;
  // Penanda "niat bayar untuk daftar forum" — HANYA true kalau item ditambahkan lewat link
  // ?forGabung=1 di halaman /gabung. Lihat docs/arsitektur-backbone-ikpm.md
  // § "Pemisahan Donasi vs Registrasi Forum". Default false — donasi/pembelian biasa TIDAK
  // PERNAH mengaktifkan keanggotaan forum meski itemId-nya kebetulan cocok syarat iuran.
  forGabung?:  boolean;
};

export type CartItem = {
  id:        string;
  itemType:  CartItemType;
  itemId:    string | null;
  name:      string;
  unitPrice: number;
  quantity:  number;
  notes:     string | null;
  sortOrder: number;
  // Foto sampul (square) — hanya diisi keranjang/page.tsx (dipakai display), opsional di
  // titik konstruksi lain (mis. checkout/page.tsx) yang tidak butuh menampilkan foto.
  coverUrl?: string | null;
};

export type CartData = {
  cartId:    string;
  items:     CartItem[];
  subtotal:  number;
  expiresAt: string;
};

export type CheckoutCustomerData = {
  phone?:  string;
  email?:  string;
  name?:   string;
  method:  "cash" | "transfer" | "qris";
  notes?:  string;
  // Bukti verifikasi OTP sekali-pakai dari /api/akun/verify-otp (type "checkout_verify") —
  // WAJIB terisi kalau nomor HP di atas cocok data yang sudah ada di sistem (dicek ulang
  // server-side, TIDAK percaya klaim client). Lihat docs/arsitektur-billing.md § 16.
  verifyToken?: string;
};

export type SellerGroup = {
  key:             string;
  sellerType:      "tenant" | "mitra";
  sellerId:        string | null;
  // Produsen pengirim kelompok ini (null = barang toko/internal atau mitra). Satu kelompok/pengiriman per produsen — ADR-0005.
  producerId:      string | null;
  sellerName:      string;
  originCityId:    number;
  originCityName:  string;
  items: Array<{
    cartItemId:  string;
    productId:   string;
    name:        string;
    quantity:    number;
    weightGram:  number;
    // Gratis ongkir — dipakai client (checkout-form.tsx) hitung diskon proporsional-berat
    // SETELAH tujuan diketahui (matching by name, bukan ID — lihat docs/arsitektur-addon-ongkir.md
    // § "RENCANA — Gratis Ongkir per Produk"). "none" untuk produk mitra (selalu, tidak pernah
    // dibaca dari product.freeShippingMode — sama scope decision seperti originCityId).
    freeShippingMode:      "none" | "all" | "regions";
    freeShippingProvinces: { id: number; name: string }[];
    freeShippingCities:    { id: number; name: string }[];
  }>;
  totalWeightGram: number;
  // Opsi COD & Ambil Sendiri milik penjual grup ini — dari mitras (sellerType='mitra') atau
  // settings toko group "toko" (sellerType='tenant'). Lihat docs/arsitektur-billing.md
  // § COD & Ambil Sendiri.
  codEnabled:         boolean;
  pickupEnabled:      boolean;
  pickupLocationName: string | null;
  pickupAddress:      string | null;
  pickupMapsUrl:      string | null;
};

export type CheckoutShippingLine = {
  sellerType:      "tenant" | "mitra";
  sellerId:        string | null;
  // Produsen pengirim — DIVALIDASI server terhadap produsen item di keranjang (resolveLineProducers), bukan dipercaya.
  producerId?:     string | null;
  sellerName:      string;
  // courier/*, hanya terisi kalau deliveryMethod === "courier".
  originCityId?:    number;
  originCityName?:  string;
  courier?:         string;
  service?:         string;
  serviceDesc?:     string;
  etd?:             string;
  weightGram?:      number;
  cost:            number;
  // Nominal yang sudah dipotong dari ongkir normal karena produk gratis-ongkir — murni display
  // ("Hemat RpX"), `cost` di atas SUDAH final/terdiskon. Tidak pernah dipakai validasi apa pun.
  freeShippingDiscount?: number;
  // Delivery method "pickup" → cost selalu 0, paymentMethod selalu "prepaid" (server re-cek ini,
  // jangan percaya client). pickupLocationName/Address/MapsUrl hanya terisi untuk pickup.
  deliveryMethod:  "courier" | "pickup";
  paymentMethod:   "prepaid" | "cod";
  pickupLocationName?: string | null;
  pickupAddress?:      string | null;
  pickupMapsUrl?:       string | null;
};

export type CheckoutShippingData = {
  cityId:    number;
  cityName:  string;
  address?:  string;
  /** Alamat dari buku alamat pembeli (login). Bila ada, SERVER menurunkan cityId/cityName/address/penerima dari sana dan mengabaikan kiriman klien. */
  addressId?: string;
  lines:     CheckoutShippingLine[];
};

// ─── Cookie helper ────────────────────────────────────────────────────────────

const COOKIE_NAME = "cart_session";
const CART_TTL_HOURS = 24;

function formatEventDateWib(date: Date | null, timezone: string): string {
  if (!date) return "-";
  return `${formatInTz(date, timezone, {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  })} ${tzLabel(timezone)}`;
}

async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}

async function setSessionToken(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge:   CART_TTL_HOURS * 60 * 60,
    path:     "/",
  });
}

// ─── getOrCreateCart ──────────────────────────────────────────────────────────
// Internal: resolve or create cart by session token. Returns cart ID.

async function getOrCreateCart(
  db: ReturnType<typeof createTenantDb>["db"],
  schema: ReturnType<typeof createTenantDb>["schema"]
): Promise<string> {
  const token = await getSessionToken();

  if (token) {
    const [existing] = await db
      .select({ id: schema.carts.id, expiresAt: schema.carts.expiresAt })
      .from(schema.carts)
      .where(eq(schema.carts.sessionToken, token))
      .limit(1);

    if (existing && existing.expiresAt > new Date()) {
      return existing.id;
    }
  }

  // Create new cart
  const newToken   = crypto.randomUUID();
  const expiresAt  = new Date(Date.now() + CART_TTL_HOURS * 60 * 60 * 1000);

  const [cart] = await db
    .insert(schema.carts)
    .values({ sessionToken: newToken, expiresAt })
    .returning({ id: schema.carts.id });

  await setSessionToken(newToken);
  return cart.id;
}

// ─── getCartAction ────────────────────────────────────────────────────────────

export async function getCartAction(slug: string): Promise<ActionResult<CartData | null>> {
  try {
    const token = await getSessionToken();
    if (!token) return { success: true, data: null };

    const { db: tenantDb, schema } = createTenantDb(slug);

    const [cart] = await tenantDb
      .select({ id: schema.carts.id, expiresAt: schema.carts.expiresAt })
      .from(schema.carts)
      .where(eq(schema.carts.sessionToken, token))
      .limit(1);

    if (!cart || cart.expiresAt <= new Date()) return { success: true, data: null };

    const items = await tenantDb
      .select()
      .from(schema.cartItems)
      .where(eq(schema.cartItems.cartId, cart.id))
      .orderBy(schema.cartItems.sortOrder, schema.cartItems.createdAt);

    const cartItems: CartItem[] = items.map((it) => ({
      id:        it.id,
      itemType:  it.itemType as CartItemType,
      itemId:    it.itemId,
      name:      it.name,
      unitPrice: parseFloat(String(it.unitPrice)),
      quantity:  it.quantity,
      notes:     it.notes,
      sortOrder: it.sortOrder,
    }));

    const subtotal = cartItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);

    return {
      success: true,
      data: {
        cartId:    cart.id,
        items:     cartItems,
        subtotal,
        expiresAt: cart.expiresAt.toISOString(),
      },
    };
  } catch (err) {
    console.error("[getCartAction]", err);
    return { success: false, error: "Gagal memuat keranjang." };
  }
}

// ─── previewVoucherAction ──────────────────────────────────────────────────────
// Preview murni untuk tampilan di halaman keranjang — TIDAK mengunci voucher row, TIDAK
// menaikkan usedCount, TIDAK mutasi apa pun. Boleh sedikit stale (race window sampai checkout
// sungguhan) — checkoutAction SELALU re-validasi dari nol di dalam transaction-nya sendiri
// (§ Alur Checkout, docs/arsitektur-voucher.md). `customer` opsional karena halaman keranjang
// biasanya belum tentu sudah tahu nomor HP/email customer (baru diisi di langkah checkout) —
// kalau kosong, validasi restrictPhone/restrictEmail/usageLimitPerCustomer di-skip untuk
// preview (tetap divalidasi penuh saat checkout sungguhan).
export type VoucherPreview = {
  valid:           boolean;
  error?:          string;
  voucherName?:    string;
  perItemDiscount?: Record<string, number>; // cartItemId -> nominal potongan
  totalDiscount?:   number;
};

export async function previewVoucherAction(
  slug: string,
  code: string,
  customer?: { phone?: string; email?: string },
): Promise<ActionResult<VoucherPreview>> {
  try {
    const token = await getSessionToken();
    if (!token) return { success: true, data: { valid: false, error: "Keranjang tidak ditemukan." } };

    const { db: tenantDb, schema } = createTenantDb(slug);

    const [cart] = await tenantDb
      .select({ id: schema.carts.id })
      .from(schema.carts)
      .where(eq(schema.carts.sessionToken, token))
      .limit(1);
    if (!cart) return { success: true, data: { valid: false, error: "Keranjang tidak ditemukan." } };

    const cartItems = await tenantDb
      .select()
      .from(schema.cartItems)
      .where(eq(schema.cartItems.cartId, cart.id))
      .orderBy(schema.cartItems.sortOrder);
    if (!cartItems.length) return { success: true, data: { valid: false, error: "Keranjang kosong." } };

    const voucherRow = await findVoucherByCode(tenantDb, schema, code, false);
    if (!voucherRow) return { success: true, data: { valid: false, error: "Kode voucher tidak ditemukan." } };

    const normalizedPhone = customer?.phone ? normalizePhone(customer.phone) : null;
    const emailTrim       = customer?.email?.trim() || null;

    const existingRedemptions = await countCustomerRedemptions(tenantDb, schema, voucherRow.id, {
      phone: normalizedPhone, email: emailTrim,
    });

    // Re-fetch harga + mitraId per item (SAMA seperti loop resolusi di checkoutAction) — supaya
    // preview TIDAK pernah menampilkan diskon untuk produk mitra yang nanti dikecualikan saat
    // checkout sungguhan (staleness harga boleh, staleness "berlaku/tidaknya diskon" tidak boleh).
    // Tier harga dari SESI (bukan dari client) — sama dengan checkoutAction supaya diskon voucher
    // dihitung dari harga yang sama dengan yang nanti ditagih.
    const previewSession = await auth.api.getSession({ headers: await headers() });
    const priceTier      = await resolveViewerTier(previewSession?.user?.id, slug);
    const resolvedCartIds: (string | null)[] = []; // sejajar dengan voucherResolvedItems
    const voucherResolvedItems: ResolvedCartItemForVoucher[] = [];
    for (const item of cartItems) {
      let unitPrice = parseFloat(String(item.unitPrice));
      let mitraId: string | null = null;
      let previewProducerId: string | null = null;
      // voucherTargetId = ID PRODUK INDUK untuk item bervariasi (VoucherTargetPicker cuma
      // pernah simpan products.id) — lihat resolve-product-item.ts. Sama seperti checkoutAction.
      let voucherTargetId = item.itemId;
      if (item.itemId) {
        if (item.itemType === "product") {
          const resolved = await resolveProductCartItem(tenantDb, schema, item.itemId, priceTier);
          if (resolved) { unitPrice = resolved.price; mitraId = resolved.mitraId; voucherTargetId = resolved.productId; previewProducerId = resolved.mitraId ? null : resolved.producerId; }
        } else if (item.itemType === "ticket") {
          const [ticket] = await tenantDb
            .select({ price: schema.eventTickets.price })
            .from(schema.eventTickets).where(eq(schema.eventTickets.id, item.itemId)).limit(1);
          if (ticket) unitPrice = parseFloat(String(ticket.price));
        } else if (item.itemType === "donation") {
          // Sama dengan checkout: biaya sembelih qurban adalah baris terpisah
          const donation = await resolveDonationItem(createTenantDb(slug), { campaignId: item.itemId, amount: unitPrice, notes: item.notes });
          if (donation.ok) voucherTargetId = donation.animalId ?? donation.campaignId;
          if (donation.ok && donation.fee > 0) {
            unitPrice = donation.unitPrice - donation.fee;
            resolvedCartIds.push(null); // baris biaya tidak punya item keranjang sendiri
            voucherResolvedItems.push({ itemType: "custom", itemId: null, unitPrice: donation.fee, quantity: 1, mitraId: null, producerId: null });
          }
        }
      }
      resolvedCartIds.push(item.id);
      voucherResolvedItems.push({ itemType: item.itemType, itemId: voucherTargetId, unitPrice, quantity: item.quantity, mitraId, producerId: previewProducerId });
    }
    // Promo Produsen (K23): persentase bagian tenant TERKINI dipakai sebagai batas potongan — sama dengan checkout.
    if (voucherRow.ownerProducerId) {
      const shares = await loadProducerSharePercents(tenantDb, schema, voucherResolvedItems.map((v) => v.producerId));
      for (const v of voucherResolvedItems) v.sharePercent = v.producerId ? shares.get(v.producerId) ?? null : null;
    }

    const result = computeVoucherDiscount(
      voucherRow, { phone: normalizedPhone, email: emailTrim }, existingRedemptions, voucherResolvedItems,
    );
    if ("error" in result) return { success: true, data: { valid: false, error: result.error } };

    const perItemDiscount: Record<string, number> = {};
    result.perItemDiscount.forEach((discount, index) => {
      const cartItemId = resolvedCartIds[index];
      if (cartItemId) perItemDiscount[cartItemId] = discount;
    });

    return {
      success: true,
      data: { valid: true, voucherName: result.voucher.name, perItemDiscount, totalDiscount: result.totalDiscount },
    };
  } catch (err) {
    console.error("[previewVoucherAction]", err);
    return { success: false, error: "Gagal memeriksa voucher." };
  }
}

// ─── addToCartAction ──────────────────────────────────────────────────────────

export async function addToCartAction(
  slug: string,
  item: CartItemInput
): Promise<ActionResult<{ cartItemId: string }>> {
  if (!item.name?.trim()) return { success: false, error: "Nama item tidak boleh kosong." };
  // Tiket hanya masuk keranjang lewat form pendaftaran event (ada data peserta + aturan penjualan)
  if (item.itemType === "ticket") return { success: false, error: "Daftar lewat halaman event untuk menambahkan tiket." };
  // Keranjang publik hanya menerima produk dan donasi ("custom" hanya untuk tagihan buatan pengurus)
  if (item.itemType !== "product" && item.itemType !== "donation") return { success: false, error: "Item tidak dikenal." };
  if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) return { success: false, error: "Harga tidak valid." };
  const requestedQty = item.itemType === "donation" ? 1 : (item.quantity ?? 1);
  const ip = getClientIpFromHeaders(await headers());
  if (!checkRateLimit(`cart-add:${ip}`, 120, 10 * 60_000).allowed)
    return { success: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  if (!Number.isInteger(requestedQty) || requestedQty < 1) {
    return { success: false, error: "Kuantitas tidak valid." };
  }

  try {
    const { db: tenantDb, schema } = createTenantDb(slug);

    // Produk yang produsennya dinonaktifkan tidak boleh masuk keranjang. Hanya MENOLAK bila terbukti nonaktif —
    // item yang tak ter-resolve diperlakukan seperti sebelumnya (checkout yang menolak). Authoritative = checkoutAction.
    if (item.itemType === "product" && item.itemId) {
      const resolved = await resolveProductCartItem(tenantDb, schema, item.itemId);
      if (resolved && !resolved.producerActive) return { success: false, error: "Produk ini sedang tidak tersedia." };
    }

    // Donasi: nama, nominal, dan catatan ditentukan server
    if (item.itemType === "donation") {
      const donation = await resolveDonationItem(createTenantDb(slug), { campaignId: item.itemId, amount: item.unitPrice, notes: item.notes });
      if (!donation.ok) return { success: false, error: donation.error };
      item = { ...item, itemId: donation.campaignId, name: donation.name, unitPrice: donation.unitPrice, notes: donation.notes ?? undefined };
    }

    const cartId = await getOrCreateCart(tenantDb, schema);

    // Produk yang sama → tambah jumlah. Donasi TIDAK pernah digabung (nominal/atas nama/anonim bisa berbeda).
    if (item.itemId && item.itemType === "product") {
      const [existing] = await tenantDb
        .select({ id: schema.cartItems.id, quantity: schema.cartItems.quantity })
        .from(schema.cartItems)
        .where(and(
          eq(schema.cartItems.cartId, cartId),
          eq(schema.cartItems.itemId, item.itemId)
        ))
        .limit(1);

      if (existing) {
        await tenantDb
          .update(schema.cartItems)
          .set({
            quantity: existing.quantity + requestedQty,
            // Retroaktif: kalau user kembali lewat link /gabung untuk item yang sudah ada di
            // cart (ditambahkan sebelumnya lewat jalur biasa), tandai baris yang sudah ada —
            // jangan pernah UN-tandai baris yang sebelumnya sudah true hanya karena panggilan
            // ini forGabung=false.
            ...(item.forGabung ? { forGabungRegistration: true } : {}),
          })
          .where(eq(schema.cartItems.id, existing.id));

        revalidatePath(`/${slug}/keranjang`);
        return { success: true, data: { cartItemId: existing.id } };
      }
    }

    // Count existing items untuk sort_order
    const [{ cnt }] = await tenantDb
      .select({ cnt: sql<number>`count(*)` })
      .from(schema.cartItems)
      .where(eq(schema.cartItems.cartId, cartId));

    const [cartItem] = await tenantDb
      .insert(schema.cartItems)
      .values({
        cartId,
        itemType:  item.itemType,
        itemId:    item.itemId ?? null,
        name:      item.name.trim(),
        unitPrice: item.unitPrice.toFixed(2),
        quantity:  requestedQty,
        notes:     item.notes?.trim() ?? null,
        sortOrder: Number(cnt),
        forGabungRegistration: !!item.forGabung,
      })
      .returning({ id: schema.cartItems.id });

    revalidatePath(`/${slug}/keranjang`);
    return { success: true, data: { cartItemId: cartItem.id } };
  } catch (err) {
    console.error("[addToCartAction]", err);
    return { success: false, error: "Gagal menambahkan item." };
  }
}

// Item keranjang hanya boleh diubah/dihapus oleh pemilik cookie keranjang itu
async function ownCartItem(
  db: ReturnType<typeof createTenantDb>["db"],
  schema: ReturnType<typeof createTenantDb>["schema"],
  cartItemId: string,
) {
  const token = await getSessionToken();
  if (!token) return null;
  const [row] = await db
    .select({ itemType: schema.cartItems.itemType })
    .from(schema.cartItems)
    .innerJoin(schema.carts, eq(schema.carts.id, schema.cartItems.cartId))
    .where(and(eq(schema.cartItems.id, cartItemId), eq(schema.carts.sessionToken, token)))
    .limit(1);
  return row ?? null;
}

// ─── updateCartItemQtyAction ──────────────────────────────────────────────────

export async function updateCartItemQtyAction(
  slug: string,
  cartItemId: string,
  quantity: number
): Promise<ActionResult> {
  if (quantity < 1) return { success: false, error: "Kuantitas minimal 1." };

  try {
    const { db: tenantDb, schema } = createTenantDb(slug);
    const own = await ownCartItem(tenantDb, schema, cartItemId);
    if (!own) return { success: false, error: "Item tidak ditemukan di keranjang Anda." };
    if (own.itemType === "ticket" && quantity !== 1) return { success: false, error: "Satu tiket per pendaftaran." };
    if (own.itemType === "donation" && quantity !== 1) return { success: false, error: "Untuk berdonasi lagi, tambahkan dari halaman campaign." };
    await tenantDb
      .update(schema.cartItems)
      .set({ quantity })
      .where(eq(schema.cartItems.id, cartItemId));

    revalidatePath(`/${slug}/keranjang`);
    return { success: true, data: undefined };
  } catch (err) {
    console.error("[updateCartItemQtyAction]", err);
    return { success: false, error: "Gagal update kuantitas." };
  }
}

// ─── removeCartItemAction ─────────────────────────────────────────────────────

export async function removeCartItemAction(
  slug: string,
  cartItemId: string
): Promise<ActionResult> {
  try {
    const { db: tenantDb, schema } = createTenantDb(slug);
    if (!(await ownCartItem(tenantDb, schema, cartItemId))) return { success: false, error: "Item tidak ditemukan di keranjang Anda." };
    await tenantDb
      .delete(schema.cartItems)
      .where(eq(schema.cartItems.id, cartItemId));

    revalidatePath(`/${slug}/keranjang`);
    return { success: true, data: undefined };
  } catch (err) {
    console.error("[removeCartItemAction]", err);
    return { success: false, error: "Gagal menghapus item." };
  }
}

// ─── clearCartAction ──────────────────────────────────────────────────────────

export async function clearCartAction(slug: string): Promise<ActionResult> {
  try {
    const token = await getSessionToken();
    if (!token) return { success: true, data: undefined };

    const { db: tenantDb, schema } = createTenantDb(slug);
    const [cart] = await tenantDb
      .select({ id: schema.carts.id })
      .from(schema.carts)
      .where(eq(schema.carts.sessionToken, token))
      .limit(1);

    if (cart) {
      await tenantDb.delete(schema.cartItems).where(eq(schema.cartItems.cartId, cart.id));
    }

    revalidatePath(`/${slug}/keranjang`);
    return { success: true, data: undefined };
  } catch (err) {
    console.error("[clearCartAction]", err);
    return { success: false, error: "Gagal mengosongkan keranjang." };
  }
}

// ─── checkoutAction ───────────────────────────────────────────────────────────
// Buat invoice dari cart. Harga di-re-fetch dari DB (tidak percaya snapshot).
// Untuk item custom (donation/manual), pakai harga snapshot karena tidak ada produk di DB.

export async function checkoutAction(
  slug: string,
  customer: CheckoutCustomerData,
  shipping?: CheckoutShippingData,
  voucherCode?: string,
): Promise<ActionResult<{ invoiceId: string; invoiceNumber: string }>> {
  if (!customer.phone?.trim()) {
    return { success: false, error: "Nomor HP wajib diisi." };
  }
  if (!customer.name?.trim()) {
    return { success: false, error: "Nama wajib diisi." };
  }
  // Pembatas per IP — checkoutAction bisa dipanggil langsung (bukan hanya dari form) dan menjawab
  // `otp_required` hanya bila nomor terdaftar, jadi tanpa batas ia bisa dipakai menebak nomor anggota.
  // Batas umum longgar; batas khusus jawaban "terdaftar" lebih ketat. Angka sengaja tidak terlalu kecil:
  // jalakarta.com di balik Cloudflare tanpa real_ip di Nginx, sehingga IP yang terbaca bisa IP edge yang
  // dipakai bersama banyak pengunjung (lihat docs/arsitektur-keamanan.md). Kecilkan setelah CF-Connecting-IP aktif.
  const clientIp = getClientIpFromHeaders(await headers());
  if (!checkRateLimit(`checkout:${clientIp}`, 120, 10 * 60_000).allowed) {
    return { success: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  }

  // Alamat dari BUKU ALAMAT pembeli: server yang menurunkan tujuan, detail, dan penerima (pemilik dari sesi, query terikat pemilik) —
  // kiriman klien untuk field-field itu diabaikan. addressId milik orang lain / tak ada → ditolak. Doc: docs/arsitektur-alamat.md § 18.
  let addressSnapshot: { recipientName: string; recipientPhone: string } | null = null;
  if (shipping?.addressId) {
    const owner = await resolveAddressOwner();
    const saved = owner && isUuid(shipping.addressId) ? await getAddress(owner, shipping.addressId) : null;
    if (!saved) return { success: false, code: "address_not_found", error: "Alamat tersimpan tidak ditemukan. Pilih ulang alamat pengiriman." };
    shipping = { ...shipping, cityId: saved.destination.id, cityName: saved.destination.label, address: saved.detail };
    addressSnapshot = { recipientName: saved.recipientName, recipientPhone: saved.phone };
  }

  // Alamat detail wajib kalau ADA baris pengiriman kurir (bukan Ambil Sendiri semua) — server
  // TIDAK PERNAH percaya validasi client saja, checkoutAction bisa dipanggil langsung tanpa
  // lewat form. Lihat docs/arsitektur-billing.md § 16.
  const hasCourierLine = shipping?.lines.some((l) => l.deliveryMethod === "courier") ?? false;
  if (hasCourierLine && !shipping?.address?.trim()) {
    return { success: false, error: "Alamat detail wajib diisi." };
  }

  await lapseUnpaidTicketInvoices(slug);

  try {
    const token = await getSessionToken();
    if (!token) return { success: false, error: "Keranjang tidak ditemukan." };

    const tenantDb = createTenantDb(slug);
    const { db: tdb, schema } = tenantDb;

    // ── Gate anti-fraud: kalau nomor HP ini cocok data yang sudah ada, WAJIB ada bukti
    // verifikasi OTP yang valid — jangan pernah percaya nama/email dari client begitu saja
    // untuk nomor yang match, siapa pun bisa memanggil Server Action ini langsung (bypass UI/
    // gate OTP di checkout-form.tsx, itu cuma UX, bukan proteksi nyata). Server SENDIRI yang
    // menentukan `found`, bukan menerima klaim `found`/`verified` dari client. Pola sama
    // `claimToken` di /api/akun/register (DELETE...RETURNING atomic, sekali pakai). Lihat
    // docs/arsitektur-billing.md § 16.
    const normalizedPhoneForCheck = normalizePhone(customer.phone) ?? customer.phone.trim();
    const session = await auth.api.getSession({ headers: await headers() });

    // Record milik user yang LOGIN (id dari SESI, bukan dari nomor yang diketik) diabaikan saat
    // mencocokkan nomor — pemilik akun tidak diminta OTP untuk datanya sendiri (form mengisi nomor
    // ini otomatis dari akun tanpa blur, jadi tanpa ini mereka kena error OTP tanpa kolom OTP).
    // JANGAN ganti jadi "nomor == nomor akun": phone/whatsapp akun bisa diubah user tanpa
    // verifikasi, penyerang tinggal mengisi nomor korban. Nomor yang juga cocok dengan data ORANG
    // LAIN tetap wajib OTP. Lihat docs/arsitektur-keamanan.md § 4c + arsitektur-billing.md § 16.x.
    const sessionSelf = session?.user?.id
      ? await resolveIdentity(db, { betterAuthUserId: session.user.id, phone: null, email: null })
      : null;

    const contactMatch = await resolveCheckoutContact(db, tdb, schema, normalizedPhoneForCheck, {
      memberId:  sessionSelf?.memberId,
      profileId: sessionSelf?.profileId,
    });
    // Nomor cocok data lama tapi TIDAK ADA kanal OTP sama sekali (WA tenant tak tersedia DAN tak ada
    // email terverifikasi) → jangan buntukan pembeli: lanjut sebagai TAMU TAK TERTAUT (identitas
    // tidak di-resolve dari nomor/email, tak ada data lama terbuka). Server menghitung kanal SENDIRI —
    // klien tak bisa meminta jalur ini. Lihat docs/arsitektur-billing.md § "Gate OTP checkout — kanal email".
    let unlinkedGuest = false;
    let otpVerified   = false; // nomor terbukti milik pembeli (OTP valid) — dipakai keputusan HAK AKSES di bawah
    if (contactMatch.found && !customer.verifyToken) {
      const waOk    = await isWaOtpAvailable(tenantDb);
      const emailOk = !!contactMatch.verifiedEmail && await isEmailOtpSendable(tenantDb);
      if (!waOk && !emailOk) unlinkedGuest = true;
    }

    if (contactMatch.found && !unlinkedGuest) {
      if (!customer.verifyToken) {
        if (!checkRateLimit(`checkout-registered:${clientIp}`, 20, 10 * 60_000).allowed) {
          return { success: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
        }
        return { success: false, code: "otp_required", error: "Nomor HP ini terdaftar di sistem kami — verifikasi OTP diperlukan sebelum lanjut." };
      }
      const [proof] = await db
        .delete(verification)
        .where(and(
          eq(verification.identifier, `checkout-verify:${customer.verifyToken}`),
          gt(verification.expiresAt, new Date()),
        ))
        .returning({ value: verification.value });
      if (!proof || proof.value !== normalizedPhoneForCheck) {
        // verifyToken palsu juga membocorkan "nomor terdaftar" — hitung ke batas yang sama.
        if (!checkRateLimit(`checkout-registered:${clientIp}`, 20, 10 * 60_000).allowed) {
          return { success: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
        }
        return { success: false, code: "otp_required", error: "Verifikasi OTP tidak valid atau sudah kadaluarsa. Ulangi proses verifikasi." };
      }
      otpVerified = true;
    }

    // ── Lookup identitas via resolveIdentity ─────────────────────────────────
    // Urutan: session login → public.profiles → public.members → guest
    // Query ke public schema — di luar transaction tenant di bawah (koneksi/DB berbeda).
    // Tier harga pembeli dari SESI login (tamu/login/anggota) — dipakai resolveProductCartItem
    // supaya harga yang ditagih = harga tier yang tampil di halaman produk. Lihat
    // docs/arsitektur-product.md § "Harga Berlapis — Enforcement Server-side di Checkout".
    const priceTier = await resolveViewerTier(session?.user?.id, slug);

    const identity = await resolveIdentity(db, {
      betterAuthUserId: session?.user?.id ?? null,
      // Tamu tak tertaut: jangan cocokkan nomor/email ke member/profile mana pun (hanya sesi login).
      phone: unlinkedGuest ? null : normalizePhone(customer.phone),
      email: unlinkedGuest ? null : (customer.email?.trim() || null),
    });

    const memberId  = identity.memberId;
    const profileId = identity.profileId;

    // Identitas TERBUKTI untuk keputusan HAK AKSES (tiket khusus anggota/terdaftar): hanya dari sesi login,
    // atau dari nomor yang lolos OTP. `identity` di atas juga mencocokkan EMAIL/nomor mentah dari klien tanpa
    // bukti kepemilikan (untuk menautkan invoice) — TIDAK boleh dipakai memberi hak. Lihat review keamanan 2026-10-10.
    const proven = otpVerified
      ? await resolveIdentity(db, { betterAuthUserId: session?.user?.id ?? null, phone: normalizePhone(customer.phone), email: null })
      : sessionSelf;
    const provenMemberId  = proven?.memberId  ?? null;
    const provenProfileId = proven?.profileId ?? null;
    let customerName = (customer.name?.trim() || identity.resolvedName || "").slice(0, 100); // dikirim ulang lewat notifikasi

    if (!customerName) {
      customerName = customer.phone?.trim() || customer.email?.trim() || "Guest";
    }

    const paymentSettings   = await getSettings(tenantDb, "payment");
    const uniqueCodeEnabled = paymentSettings["unique_code_enabled"] === true;
    const tenantTimezone    = await getTenantTimezone(tenantDb);
    // Untuk re-verifikasi server-side opsi COD/pickup penjual "tenant" di shipping lines —
    // jangan percaya boolean deliveryMethod/paymentMethod yang dikirim client apa adanya.
    const tokoSettings      = await getTokoSettings(slug);

    // ── Ongkir DIHITUNG ULANG server (docs/arsitektur-portal-produsen.md § 26) — SEBELUM transaksi (panggilan jaringan tak boleh di dalamnya).
    // Klien hanya memilih kurir+layanan+kota tujuan; berat/asal/harga/etd/diskon gratis-ongkir diturunkan server dan menimpa kiriman klien.
    // Sidik jari isi keranjang dibandingkan lagi di dalam transaksi: keranjang berubah sesudah verifikasi → tolak.
    let shippingFingerprint: string | null = null;
    {
      const [cartRow] = await tdb.select({ id: schema.carts.id }).from(schema.carts).where(eq(schema.carts.sessionToken, token)).limit(1);
      if (!cartRow) return { success: false, error: "Keranjang tidak ditemukan atau sudah kadaluarsa." };
      const preItems = await tdb.select().from(schema.cartItems).where(eq(schema.cartItems.cartId, cartRow.id));
      // Sidik jari SELALU dihitung (juga untuk keranjang tanpa produk): produk yang ditambahkan sesudah pre-cek tidak boleh lolos tanpa verifikasi
      shippingFingerprint = cartFingerprint(preItems);
      if (preItems.some((it) => it.itemType === "product")) {
        // Tanpa `shipping` pun diverifikasi: keranjang berisi barang fisik berbobot + ongkir aktif WAJIB membawa pilihan pengiriman
        const [tenantRow] = await db.select({ name: tenants.name }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
        const verified = await verifyShippingLines({
          slug, tenantName: tenantRow?.name ?? slug, lines: shipping?.lines ?? [], cityId: shipping?.cityId ?? 0, cityHint: shipping?.cityName ?? "",
          items: preItems.map((it) => ({ id: it.id, itemType: it.itemType, itemId: it.itemId, name: it.name, quantity: it.quantity })),
          tokoSettings, requireLines: true,
        });
        if (!verified.ok) return { success: false, error: verified.error };
        if (shipping) shipping = { ...shipping, cityName: verified.cityName, lines: verified.lines };
      } else {
        shipping = undefined; // tanpa produk fisik tidak ada ongkir — abaikan kiriman klien (tidak ada baris pengiriman hantu)
      }
    }

    // ── Transaction: lock cart FOR UPDATE mencegah double-checkout dari klik ganda /
    // double-tap / retry jaringan. Request kedua yang datang hampir bersamaan akan
    // menunggu lock cart ini, lalu menemukan cart_items sudah kosong (sudah diproses
    // request pertama) dan berhenti tanpa membuat invoice duplikat.
    // Pattern sama dengan lock invoice di confirmInvoicePaymentAction (billing/actions.ts).
    type TxResult =
      | { error: string }
      | { duplicate: true; invoiceId: string; invoiceNumber: string }
      | {
          invoiceId: string; invoiceNumber: string; total: number; uniqueCode: number; dueDate: string;
          isFullyPaid: boolean; voucherDiscountTotal: number;
          newEventRegs: Array<{ eventId: string; regNumber: string; attendeeName: string; attendeePhone: string | null; attendeeEmail: string | null; confirmed: boolean }>;
        };

    // Semua yang butuh koneksi sendiri dihitung SEBELUM transaksi. Di dalam transaksi dilarang query lewat
    // koneksi lain: pool hanya 10, kalau semuanya memegang transaksi tak ada yang bisa maju (macet total).
    const [tenantRef = null] = await db.select({ id: tenants.id, tenantType: tenants.tenantType }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
    const isProvenMember     = !!(provenMemberId && tenantRef && (await isTenantMember(provenMemberId, tenantRef)));
    const generalEligibility = await checkGeneralRegistrationEligibility(provenMemberId, provenProfileId);
    const tenantCouriers     = await loadTenantCouriers(slug);

    const txResult: TxResult = await tdb.transaction(async (tx) => {
      // Helper yang menerima tenantDb dijalankan di koneksi transaksi ini
      const sameTx = { ...tenantDb, db: tx as unknown as typeof tenantDb.db };
      const [lockedCart] = await tx
        .select({ id: schema.carts.id })
        .from(schema.carts)
        .where(sql`${schema.carts.sessionToken} = ${token} FOR UPDATE`)
        .limit(1);

      if (!lockedCart) return { error: "Keranjang tidak ditemukan atau sudah kadaluarsa." };

      const cartItems = await tx
        .select()
        .from(schema.cartItems)
        .where(eq(schema.cartItems.cartId, lockedCart.id))
        .orderBy(schema.cartItems.sortOrder);

      if (!cartItems.length) return { error: "Keranjang kosong atau sudah diproses." };
      if (shippingFingerprint !== null && cartFingerprint(cartItems) !== shippingFingerprint) { // selalu terisi bila lolos pre-cek
        return { error: "Isi keranjang berubah saat checkout. Muat ulang halaman checkout lalu coba lagi." };
      }

      // ── Deteksi duplikat registrasi tiket event ─────────────────────────────
      // Kasus nyata: customer checkout tiket, ragu berhasil, checkout ulang tiket yang
      // sama beberapa menit kemudian → 2 invoice terpisah untuk 1 tiket yang sama.
      // Dibatasi ke cart yang HANYA berisi 1 tiket (kasus paling umum) — cart campuran
      // (tiket + produk/donasi) tidak dicek, untuk hindari deadlock saat customer memang
      // ingin bayar item lain sekaligus meski tiketnya sudah pernah dibuatkan invoice.
      const soleItem = cartItems.length === 1 ? cartItems[0] : null;
      if (soleItem?.itemType === "ticket" && soleItem.itemId) {
        const normalizedPhone = normalizePhone(customer.phone);
        const emailTrim       = customer.email?.trim() || null;

        const identityConditions = [
          memberId  ? eq(schema.invoices.memberId, memberId)          : null,
          profileId ? eq(schema.invoices.profileId, profileId)        : null,
          // Tamu tak tertaut: nomor/email tak terbukti milik pembeli → JANGAN dipakai mencocokkan invoice
          // orang lain (bisa membuka invoiceId milik pemegang nomor). Hanya identitas dari sesi.
          normalizedPhone && !unlinkedGuest ? eq(schema.invoices.customerPhone, normalizedPhone) : null,
          emailTrim && !unlinkedGuest ? eq(schema.invoices.customerEmail, emailTrim)    : null,
        ].filter((c): c is NonNullable<typeof c> => c !== null);

        if (identityConditions.length > 0) {
          const [dup] = await tx
            .select({ id: schema.invoices.id, invoiceNumber: schema.invoices.invoiceNumber })
            .from(schema.invoices)
            .innerJoin(schema.invoiceItems, eq(schema.invoiceItems.invoiceId, schema.invoices.id))
            .where(and(
              eq(schema.invoiceItems.itemType, "ticket"),
              eq(schema.invoiceItems.itemId, soleItem.itemId),
              inArray(schema.invoices.status, ["pending", "waiting_verification", "partial"]),
              or(...identityConditions),
            ))
            .limit(1);

          if (dup) {
            // Bersihkan cart (tiket duplikat tidak jadi dibuat) lalu arahkan ke invoice lama
            await tx.delete(schema.cartItems).where(eq(schema.cartItems.cartId, lockedCart.id));
            await tx.delete(schema.carts).where(eq(schema.carts.id, lockedCart.id));
            return { duplicate: true, invoiceId: dup.id, invoiceNumber: dup.invoiceNumber };
          }
        }
      }

      // Re-fetch harga untuk item dengan itemId (produk/tiket)
      const resolvedItems: Array<{
        itemType:  string;
        itemId:    string | null;
        name:      string;
        notes:     string | null;
        unitPrice: number;
        quantity:  number;
        mitraId:   string | null;
        // Produsen pemilik barang (server, dari products.producer_id) — snapshot ke invoice_items.producer_id. Hanya produk tenant.
        producerId: string | null;
        forGabungRegistration: boolean;
        // ID PRODUK INDUK untuk cocokkan voucher.targetItemIds — beda dari itemId di atas kalau
        // item ini variasi produk (itemId = product_variations.id, VoucherTargetPicker cuma
        // pernah menyimpan products.id). Untuk tiket/donasi/produk simple, sama persis itemId.
        voucherTargetId: string | null;
      }> = [];

      for (const item of cartItems) {
        let unitPrice = parseFloat(String(item.unitPrice));
        let mitraId: string | null = null;
        let producerId: string | null = null;
        let voucherTargetId = item.itemId;
        let name = item.name;
        let donationNotes: string | null | undefined;
        let slaughterFee = 0;

        if (item.itemId) {
          if (item.itemType === "product") {
            // resolveProductCartItem menangani KEDUA kasus: itemId = products.id (simple)
            // ATAU product_variations.id (bervariasi) — lihat resolve-product-item.ts untuk
            // root cause bug yang ditutup (voucher tidak match + celah eksklusi mitra utk
            // produk bervariasi).
            const resolved = await resolveProductCartItem(tx, schema, item.itemId, priceTier);
            // Produk/variasi yang tidak ter-resolve (dihapus, variasi nonaktif, atau itemId karangan
            // lewat addToCartAction yang menyimpan unitPrice dari client apa adanya) TIDAK BOLEH
            // jatuh ke harga snapshot client — tolak, jangan tagih harga pilihan pembeli.
            if (!resolved) {
              return { error: `"${item.name}" sudah tidak tersedia. Hapus dari keranjang lalu coba lagi.` };
            }
            // Produsen produk dinonaktifkan admin → produk tidak bisa dipesan (keputusan user 2026-10-31).
            if (!resolved.producerActive) {
              return { error: `"${item.name}" sedang tidak tersedia. Hapus dari keranjang lalu coba lagi.` };
            }
            unitPrice        = resolved.price;
            mitraId          = resolved.mitraId;
            producerId       = resolved.mitraId ? null : resolved.producerId;
            voucherTargetId  = resolved.productId;
          } else if (item.itemType === "ticket") {
            const [ticket] = await tx
              .select({
                price: schema.eventTickets.price, name: schema.eventTickets.name,
                requiresMembership: schema.eventTickets.requiresMembership,
                requiresRegistration: schema.eventTickets.requiresRegistration,
              })
              .from(schema.eventTickets)
              .where(eq(schema.eventTickets.id, item.itemId))
              .limit(1);
            // Sama seperti produk: tiket tak ditemukan → tolak, bukan pakai harga snapshot client.
            if (!ticket) {
              return { error: `Tiket "${item.name}" sudah tidak tersedia. Hapus dari keranjang lalu coba lagi.` };
            }
            // Syarat tiket DIJAGA DI SERVER (sebelumnya hanya di UI — non-anggota bisa memanggil aksi langsung).
            // Identitas dari sesi / OTP terverifikasi (identity di atas), BUKAN dari input klien.
            // Lihat docs/arsitektur-keanggotaan.md § "Definisi anggota per konteks".
            if (ticket.requiresMembership) {
              if (!isProvenMember) {
                return { error: `Tiket "${item.name}" hanya untuk anggota aktif. Silakan login sebagai anggota terlebih dahulu.` };
              }
            }
            if (ticket.requiresRegistration) {
              const reg = generalEligibility;
              if (!reg.hasAccount) return { error: `Tiket "${item.name}" mengharuskan Anda login/daftar akun terlebih dahulu.` };
              if (!reg.eligible)   return { error: `Tiket "${item.name}" mengharuskan data pribadi Anda lengkap. Lengkapi dulu di halaman Akun.` };
            }
            unitPrice = parseFloat(String(ticket.price));
          } else if (item.itemType === "donation") {
            const donation = await resolveDonationItem(sameTx, { campaignId: item.itemId, amount: unitPrice, notes: item.notes });
            if (!donation.ok) return { error: `${item.name}: ${donation.error} Hapus dari keranjang lalu coba lagi.` };
            if (item.quantity !== 1) return { error: `"${item.name}" tidak valid. Hapus dari keranjang lalu tambahkan lagi.` };
            slaughterFee = donation.fee;
            unitPrice = donation.unitPrice - donation.fee;
            name = donation.name;
            donationNotes = donation.notes;
            voucherTargetId = donation.animalId ?? donation.campaignId;
          } else {
            return { error: `"${item.name}" tidak valid. Hapus dari keranjang lalu coba lagi.` };
          }
        } else {
          // Item tanpa itemId = harganya tidak bisa divalidasi → tolak.
          return { error: `"${item.name}" tidak valid. Hapus dari keranjang lalu coba lagi.` };
        }

        // Pemilik tiket = identitas TERBUKTI saja (sesi / nomor lolos OTP), ditulis server ke data peserta
        let notes = donationNotes !== undefined ? donationNotes : (item.notes ?? null);
        if (item.itemType === "ticket") {
          notes = JSON.stringify({ ...parseTicketAttendee("ticket", notes), ownerMemberId: provenMemberId, ownerProfileId: provenProfileId });
        }

        resolvedItems.push({
          itemType:  item.itemType,
          itemId:    item.itemId,
          name,
          notes,
          unitPrice,
          quantity:  item.quantity,
          mitraId,
          producerId,
          forGabungRegistration: item.forGabungRegistration,
          voucherTargetId,
        });
        // Biaya sembelih: baris sendiri → dijurnal sebagai pendapatan, tidak ikut terkumpul
        if (slaughterFee > 0) {
          resolvedItems.push({
            itemType: "custom", itemId: null, name: `Biaya sembelih — ${name}`, notes: null,
            unitPrice: slaughterFee, quantity: 1, mitraId: null, producerId: null,
            forGabungRegistration: false, voucherTargetId: null,
          });
        }
      }

      // ── Produsen tiap baris pengiriman (ADR-0005) — SEBELUM penulisan apa pun: `return { error }` di dalam transaksi ini
      // MENG-COMMIT (hanya throw yang rollback), jadi penolakan setelah invoice/voucher/stok ditulis meninggalkan invoice yatim.
      // Produsen sah = yang sungguh memiliki barang tenant di keranjang; klien basi/palsu ditolak di sini.
      const lineProducers = resolveLineProducers(
        shipping?.lines ?? [],
        resolvedItems.filter(it => it.itemType === "product" && !it.mitraId).map(it => it.producerId),
      );
      if (!lineProducers.ok) return { error: lineProducers.error };
      // Kurir pilihan produsen (§ 25): kurir terpilih harus ada di daftar produsennya — sebelum penulisan apa pun
      const courierErr = validateLineCouriers(
        shipping?.lines ?? [], lineProducers.producerIds,
        await loadProducerCouriers(sameTx, lineProducers.producerIds),
        tokoSettings.pickupEnabled,
        tenantCouriers,
      );
      if (courierErr) return { error: courierErr };

      // ── Validasi stok tersedia — SEBELUM invoice dibuat. Lihat docs/arsitektur-stok.md.
      // Bukan penolakan mutlak (2 checkout hampir bersamaan tetap bisa sama-sama lolos), itu
      // wajar — ditutup notifikasi "stok habis" via cron, bukan lock lintas-invoice di sini.
      const productStockItems: StockLineItem[] = resolvedItems
        .filter((it) => it.itemType === "product" && it.itemId)
        .map((it) => ({ itemId: it.itemId as string, quantity: it.quantity }));

      if (productStockItems.length > 0) {
        const stockCheck = await checkStockAvailability(tx, schema, productStockItems);
        if (!stockCheck.ok) {
          const itemName = resolvedItems.find((it) => it.itemId === stockCheck.itemId)?.name ?? "produk";
          return {
            error: stockCheck.available === 0
              ? `Stok "${itemName}" sudah habis.`
              : `Stok "${itemName}" tersisa ${stockCheck.available}, tidak cukup untuk ${stockCheck.requested} yang diminta.`,
          };
        }
      }

      // Persentase bagian tenant TERKINI per produsen — dipakai (a) batas potongan Promo Produsen, (b) SNAPSHOT di invoice_items (K25).
      // Dibaca di dalam transaksi yang sama dengan pembuatan invoice, jadi snapshot = nilai saat pembeli membayar.
      const producerShares = await loadProducerSharePercents(tx, schema, resolvedItems.map((it) => (it.itemType === "product" && !it.mitraId ? it.producerId : null)));

      // ── Resolusi voucher (opsional) — SETELAH resolvedItems (unitPrice FINAL) siap, jangan
      // pernah reimplement resolusi harga sendiri di sini. Lihat docs/arsitektur-voucher.md.
      // Lock voucher row (forUpdate) di dalam transaction yang sama dengan lock cart — cegah
      // race dua checkout bersamaan sama-sama lolos cek usageLimit voucher yang sama.
      let voucherApplication: VoucherApplicationResult | null = null;
      const normalizedCustomerPhone = normalizePhone(customer.phone);
      const customerEmailTrim       = customer.email?.trim() || null;

      if (voucherCode?.trim()) {
        const voucherRow = await findVoucherByCode(tx, schema, voucherCode, true);
        if (!voucherRow) return { error: "Kode voucher tidak ditemukan." };

        const existingRedemptions = await countCustomerRedemptions(tx, schema, voucherRow.id, {
          phone: normalizedCustomerPhone, email: customerEmailTrim,
        });

        const voucherResolvedItems: ResolvedCartItemForVoucher[] = resolvedItems.map((it) => ({
          itemType: it.itemType, itemId: it.voucherTargetId, unitPrice: it.unitPrice,
          quantity: it.quantity, mitraId: it.mitraId,
          producerId: it.itemType === "product" && !it.mitraId ? it.producerId : null,
          sharePercent: it.itemType === "product" && !it.mitraId && it.producerId ? producerShares.get(it.producerId) ?? null : null,
        }));

        const result = computeVoucherDiscount(
          voucherRow, { phone: normalizedCustomerPhone, email: customerEmailTrim },
          existingRedemptions, voucherResolvedItems,
        );
        if ("error" in result) return { error: result.error };
        voucherApplication = result;
      }

      // ── Tiket: aturan penjualan, event dikunci. SENGAJA paling akhir sebelum penulisan — sesudah lock ini tidak
      // boleh ada query lewat koneksi lain (pool kecil: pemegang lock bisa menunggu koneksi yang dipegang para penunggunya).
      const seatsByEvent = new Map<string, number>();
      const seenTickets  = new Set<string>();
      for (const item of cartItems) {
        if (item.itemType !== "ticket") continue;
        const attendee = parseTicketAttendee("ticket", item.notes);
        if (!item.itemId || item.quantity !== 1 || seenTickets.has(item.itemId) || !attendee?.attendeeName || (!attendee.attendeePhone && !attendee.attendeeEmail))
          return { error: `Data tiket "${item.name}" tidak lengkap atau ganda. Hapus dari keranjang lalu daftar ulang dari halaman event.` };
        seenTickets.add(item.itemId);
        try {
          const [t] = await tx.select({ eventId: schema.eventTickets.eventId }).from(schema.eventTickets)
            .where(eq(schema.eventTickets.id, item.itemId)).limit(1);
          const seats = t?.eventId ? seatsByEvent.get(t.eventId) ?? 0 : 0;
          const { event } = await assertTicketOnSale(tx, schema, {
            ticketId: item.itemId, today: todayInTz(tenantTimezone!), lock: true, seatsInRequest: seats,
          });
          seatsByEvent.set(event.id, seats + 1);
        } catch (err) {
          if (err instanceof TicketSaleError) return { error: `${item.name}: ${err.message}` };
          throw err;
        }
      }

      // ── Buat invoice ─────────────────────────────────────────────────────────
      const invoiceNumber  = await generateFinancialNumber(sameTx, "invoice");
      const subtotal       = resolvedItems.reduce((s, it, i) => {
        const discount  = voucherApplication?.perItemDiscount.get(i) ?? 0;
        const lineTotal = Math.max(0, it.unitPrice * it.quantity - discount);
        return s + lineTotal;
      }, 0);
      // `shipping.lines` sudah DIHITUNG ULANG server (verifyShippingLines, § 26) — cost bukan lagi kiriman klien.
      // Math.max(0, ...) dipertahankan sebagai pertahanan berlapis (lessons-learned [2026-09-15]).
      const shippingTotal  = shipping?.lines.reduce((s, l) => s + Math.max(0, l.cost), 0) ?? 0;
      const total          = subtotal + shippingTotal;
      // Voucher 100% (atau kombinasi diskon+ongkir Rp 0) → invoice langsung lunas tanpa
      // langkah bayar sama sekali. Lihat docs/arsitektur-voucher.md § "Checkout Rp 0".
      const isFullyPaid    = total <= 0;

      // Anchor ke kalender timezone tenant, bukan UTC mentah — lihat lib/tenant-timezone.ts.
      const dueDate = (() => {
        const d = anchorTodayUtc(tenantTimezone);
        d.setUTCDate(d.getUTCDate() + 3);
        return d.toISOString().slice(0, 10);
      })();

      // Kode unik TIDAK PERNAH digenerate untuk tagihan Rp 0 — tidak ada apa pun yang perlu
      // ditransfer, jadi tidak ada gunanya kode identifikasi transfer. Lihat docs/arsitektur-voucher.md.
      const uniqueCode = (uniqueCodeEnabled && total > 0) ? await generateUniqueCode(sameTx) : 0;

      const [invoice] = await tx
        .insert(schema.invoices)
        .values({
          invoiceNumber,
          sourceType:       "cart",
          sourceId:         lockedCart.id,
          customerName,
          customerPhone:    normalizedCustomerPhone,
          customerEmail:    customerEmailTrim,
          memberId,
          profileId,
          subtotal:         subtotal.toFixed(2),
          shippingTotal:    shippingTotal.toFixed(2),
          discount:         "0", // field lama, murni admin-manual — voucher TIDAK memakainya
          total:            total.toFixed(2),
          uniqueCode,
          paidAmount:       isFullyPaid ? total.toFixed(2) : "0",
          shippingCityId:   shipping?.cityId    ?? null,
          shippingCityName: shipping?.cityName  ?? null,
          shippingAddress:  shipping?.address   ?? null,
          // Penerima paket snapshot dari buku alamat (NULL = penerima sama dengan pembeli)
          shippingRecipientName:  addressSnapshot?.recipientName  ?? null,
          shippingRecipientPhone: addressSnapshot?.recipientPhone ?? null,
          status:           isFullyPaid ? "paid" : "pending",
          dueDate,
          notes:            customer.notes?.trim() ?? null,
          createdBy:        null,
          voucherId:            voucherApplication?.voucher.id ?? null,
          voucherCode:           voucherApplication?.voucher.code ?? null,
          voucherDiscountTotal:  (voucherApplication?.totalDiscount ?? 0).toFixed(2),
        })
        .returning({ id: schema.invoices.id });

      // Insert invoice items (dengan seller info untuk mitra + diskon per baris)
      await tx.insert(schema.invoiceItems).values(
        resolvedItems.map((item, i) => {
          const discountAmount = voucherApplication?.perItemDiscount.get(i) ?? 0;
          const lineTotal      = Math.max(0, item.unitPrice * item.quantity - discountAmount);
          return {
            invoiceId:   invoice.id,
            itemType:    item.itemType as "product" | "ticket" | "donation" | "custom",
            itemId:      item.itemId ?? null,
            name:        item.name,
            description: item.notes ?? null,
            unitPrice:   item.unitPrice.toFixed(2),
            quantity:    item.quantity,
            total:       lineTotal.toFixed(2),
            sortOrder:   i,
            sellerType:  (item.mitraId ? "mitra" : "tenant") as "tenant" | "mitra",
            sellerId:    item.mitraId ?? null,
            producerId:  item.itemType === "product" && !item.mitraId ? item.producerId : null,
            discountAmount: discountAmount.toFixed(2),
            voucherId:      discountAmount > 0 ? (voucherApplication?.voucher.id ?? null) : null,
            forGabungRegistration: item.forGabungRegistration,
            // Snapshot bagi hasil (K25): persentase saat checkout (hanya baris ber-produsen) + siapa yang menanggung potongan
            producerSharePercent: item.itemType === "product" && !item.mitraId && item.producerId
              ? (producerShares.get(item.producerId) ?? null)?.toFixed(2) ?? null
              : null,
            discountFundedBy: discountAmount > 0 ? (voucherApplication?.fundedBy ?? null) : null,
          };
        })
      );

      // Invoice langsung lunas (voucher 100%/Rp 0) — kurangi stok fisik sekarang juga, sama
      // seperti titik "jadi paid" lainnya di finance/billing/actions.ts. Lihat docs/arsitektur-stok.md.
      if (isFullyPaid && productStockItems.length > 0) {
        await decrementStockForInvoiceItems(tx, schema, productStockItems);
      }

      // Catat pemakaian voucher — lock yang sama dari resolusi di atas mencegah race
      // dua checkout bersamaan sama-sama lolos cek usageLimit voucher yang sama.
      if (voucherApplication) {
        await tx
          .update(schema.vouchers)
          .set({ usedCount: sql`${schema.vouchers.usedCount} + 1`, updatedAt: new Date() })
          .where(eq(schema.vouchers.id, voucherApplication.voucher.id));

        await tx.insert(schema.voucherRedemptions).values({
          voucherId:     voucherApplication.voucher.id,
          invoiceId:     invoice.id,
          customerPhone: normalizedCustomerPhone,
          customerEmail: customerEmailTrim,
          discountTotal: voucherApplication.totalDiscount.toFixed(2),
        });
      }

      // Insert shipping lines (jika ada) — validasi server-side wajib, jangan percaya
      // deliveryMethod/paymentMethod/cost yang dikirim client apa adanya. Lihat
      // docs/arsitektur-billing.md § COD & Ambil Sendiri.
      if (shipping && shipping.lines.length > 0) {
        // Re-cek opsi COD/pickup penjual mitra yang sungguhan tercatat di DB (bukan dari client).
        const mitraSellerIds = [...new Set(
          shipping.lines.filter(l => l.sellerType === "mitra" && l.sellerId).map(l => l.sellerId!)
        )];
        const mitraRows = mitraSellerIds.length > 0
          ? await tx
              .select({
                id: schema.mitras.id,
                codEnabled: schema.mitras.codEnabled,
                pickupEnabled: schema.mitras.pickupEnabled,
              })
              .from(schema.mitras)
              .where(inArray(schema.mitras.id, mitraSellerIds))
          : [];
        const mitraConfigMap = new Map(mitraRows.map(m => [m.id, m]));

        // lineProducers (produsen tiap baris) sudah divalidasi di atas, SEBELUM penulisan pertama.
        // Alamat/nama ambil-di-tempat untuk baris ber-produsen diturunkan SERVER dari gudang produsen (bukan dipercaya dari klien).
        const pickupWarehouses = await loadDefaultWarehouses(
          sameTx, lineProducers.producerIds.filter((x): x is string => !!x),
        );

        const shippingLineValues = shipping.lines.map((line, lineIdx) => {
          const sellerConfig = line.sellerType === "mitra" && line.sellerId
            ? mitraConfigMap.get(line.sellerId)
            : { codEnabled: tokoSettings.codEnabled, pickupEnabled: tokoSettings.pickupEnabled };

          // Ambil sendiri SELALU prabayar — tolak diam-diam kombinasi pickup+cod dari client
          // yang tidak seharusnya bisa terjadi lewat UI, dan re-cek pickup/cod sungguhan aktif.
          const deliveryMethod: "courier" | "pickup" =
            line.deliveryMethod === "pickup" && sellerConfig?.pickupEnabled ? "pickup" : "courier";
          const paymentMethod: "prepaid" | "cod" =
            deliveryMethod === "pickup" ? "prepaid"
              : (line.paymentMethod === "cod" && sellerConfig?.codEnabled ? "cod" : "prepaid");

          if (deliveryMethod === "pickup") {
            return {
              invoiceId:      invoice.id,
              sellerType:     line.sellerType,
              sellerId:       line.sellerId ?? null,
              producerId:     lineProducers.producerIds[lineIdx],
              sellerName:     line.sellerName,
              cost:           "0.00",
              status:         "pending" as const,
              deliveryMethod: "pickup" as const,
              paymentMethod:  "prepaid" as const,
              // Baris ber-produsen dengan gudang: nama/alamat DARI GUDANG (server); selain itu nilai klien seperti sebelumnya.
              pickupLocationName: (lineProducers.producerIds[lineIdx] && pickupWarehouses.get(lineProducers.producerIds[lineIdx]!)?.name) || line.pickupLocationName || null,
              pickupAddress:      (() => { const w = lineProducers.producerIds[lineIdx] ? pickupWarehouses.get(lineProducers.producerIds[lineIdx]!) : undefined; return w ? `${w.addressDetail}, ${w.fullLabel}` : (line.pickupAddress ?? null); })(),
              // Validasi skema URL sebelum simpan — dirender sebagai <a href> mentah di admin,
              // checkoutAction ini publik/tanpa auth, jangan percaya URL dari client apa adanya
              // (cegah javascript:/data: URI). Lihat lib/safe-url.ts.
              pickupMapsUrl:      isSafeExternalUrl(line.pickupMapsUrl) ? line.pickupMapsUrl : null,
            };
          }
          return {
            invoiceId:      invoice.id,
            sellerType:     line.sellerType,
            sellerId:       line.sellerId ?? null,
            producerId:     lineProducers.producerIds[lineIdx],
            sellerName:     line.sellerName,
            originCityId:   line.originCityId ?? null,
            originCityName: line.originCityName ?? null,
            courier:        line.courier ?? null,
            service:        line.service ?? null,
            serviceDesc:    line.serviceDesc ?? null,
            etd:            line.etd ?? null,
            weightGram:     line.weightGram ?? null,
            // Math.max(0, ...) — konsisten dengan shippingTotal di atas, cegah cost negatif.
            cost:           Math.max(0, line.cost).toFixed(2),
            freeShippingDiscount: line.freeShippingDiscount != null ? line.freeShippingDiscount.toFixed(2) : null,
            status:         "pending" as const,
            deliveryMethod: "courier" as const,
            paymentMethod,
          };
        });

        await tx.insert(schema.invoiceShippingLines).values(shippingLineValues);
      }

      // ── Efek samping "invoice langsung lunas" (Rp 0) — pola SAMA PERSIS dengan blok
      // `if (newStatus === "paid")` di confirmInvoicePaymentAction (finance/billing/actions.ts),
      // duplikasi disengaja (checkoutAction tidak boleh bergantung ke modul finance/billing).
      // TIDAK ada jurnal (recordIncome) — nominal 0, tidak ada uang masuk untuk dicatat.
      const newEventRegs: Array<{ eventId: string; regNumber: string; attendeeName: string; attendeePhone: string | null; attendeeEmail: string | null; confirmed: boolean }> = [];

      if (isFullyPaid) {
        // Sync collected_amount kampanye donasi — pakai resolvedItems (sudah di-hitung net-of-
        // diskon di atas), TIDAK re-query invoiceItems (item yang baru di-insert masih di
        // transaction yang sama, lebih murah pakai data yang sudah ada di memory).
        const campaignAmounts: Record<string, number> = {};
        resolvedItems.forEach((item, i) => {
          if (item.itemType !== "donation" || !item.itemId) return;
          const discountAmount = voucherApplication?.perItemDiscount.get(i) ?? 0;
          const lineTotal      = Math.max(0, item.unitPrice * item.quantity - discountAmount);
          campaignAmounts[item.itemId] = (campaignAmounts[item.itemId] ?? 0) + lineTotal;
        });
        for (const [cId, amt] of Object.entries(campaignAmounts)) {
          await tx.update(schema.campaigns)
            .set({ collectedAmount: sql`collected_amount + ${String(amt)}` })
            .where(eq(schema.campaigns.id, cId));
        }

        // Auto-create event_registrations dari tiket — SATU-SATUNYA implementasi, dipakai
        // bersama oleh checkoutAction (di sini) DAN confirmInvoicePaymentAction/
        // verifySubmittedPaymentAction (finance/billing/actions.ts). JANGAN tulis ulang logic
        // ini di sini — invoice_items sudah ter-insert di atas (description = item.notes),
        // helper bersama membaca langsung dari situ. Lihat lib/event-registration-sync.server.ts.
        const ticketResult = await createEventRegistrationsFromInvoiceTickets(
          tx, tenantDb, invoice.id, memberId ?? null, profileId ?? null,
        );
        newEventRegs.push(...ticketResult.created);
      }

      // Hapus cart setelah checkout berhasil — masih dalam lock yang sama
      await tx.delete(schema.cartItems).where(eq(schema.cartItems.cartId, lockedCart.id));
      await tx.delete(schema.carts).where(eq(schema.carts.id, lockedCart.id));

      return {
        invoiceId: invoice.id, invoiceNumber, total, uniqueCode, dueDate, isFullyPaid,
        voucherDiscountTotal: voucherApplication?.totalDiscount ?? 0,
        newEventRegs,
      };
    });

    if ("error" in txResult) return { success: false, error: txResult.error };

    // Hapus cookie cart (berlaku juga untuk kasus duplikat — cart sudah dibersihkan di tx)
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);

    // Duplikat: arahkan ke invoice lama yang belum lunas, tidak perlu notif baru
    // (invoice lama sudah dapat notifikasi invoice_created saat pertama kali dibuat)
    if ("duplicate" in txResult) {
      return { success: true, data: { invoiceId: txResult.invoiceId, invoiceNumber: txResult.invoiceNumber } };
    }

    void (async () => {
      const invoiceUrl = await waAppUrl(slug, `/invoice/${txResult.invoiceId}`);

      if (txResult.isFullyPaid) {
        // Voucher 100% (atau kombinasi diskon+ongkir Rp 0) — invoice sudah langsung lunas,
        // TIDAK ada apa pun yang perlu dibayar. Notifikasi STANDAR (payment_confirmed), bukan
        // notifikasi baru — pola sama dengan "pelunasan penuh cicilan" yang sudah dikunci.
        void notifyWa({
          slug, tenantDb, event: "payment_confirmed",
          phone: normalizePhone(customer.phone),
          email: customer.email,
          vars: {
            name:          customerName,
            invoiceNumber: txResult.invoiceNumber,
            amount:        waRupiah(0),
          },
        });

        for (const reg of txResult.newEventRegs) {
          const [eventDetail] = await tdb
            .select({ title: schema.events.title, slug: schema.events.slug, startsAt: schema.events.startsAt, location: schema.events.location, onlineLink: schema.events.onlineLink, eventType: schema.events.eventType })
            .from(schema.events)
            .where(eq(schema.events.id, reg.eventId))
            .limit(1);
          if (!eventDetail) continue;

          const eventUrl = await waAppUrl(slug, `/agenda/${eventDetail.slug}`);
          void notifyWa({
            slug, tenantDb, event: "event_registered",
            phone: reg.attendeePhone,
            email: reg.attendeeEmail,
            vars: {
              name:      reg.attendeeName,
              eventName: eventDetail.title,
              eventDate: formatEventDateWib(eventDetail.startsAt, tenantTimezone),
              location:  eventPlace(eventDetail, reg.confirmed),
              regNumber: reg.regNumber,
              eventUrl,
            },
          });
        }
      } else {
        void notifyWa({
          slug, tenantDb, event: "invoice_created",
          phone: normalizePhone(customer.phone),
          email: customer.email,
          vars: {
            name:          customerName,
            invoiceNumber: txResult.invoiceNumber,
            // Wajib total + uniqueCode — invoice publik selalu tampilkan nominal transfer
            // dengan kode unik ditambahkan, jangan pernah kirim total polos di sini.
            // Lihat lesson CLAUDE.md § Kode Unik Transaksi.
            amount:        waRupiah(txResult.total + txResult.uniqueCode),
            dueDate:       txResult.dueDate,
            invoiceUrl,
          },
        });
      }
    })();

    return { success: true, data: { invoiceId: txResult.invoiceId, invoiceNumber: txResult.invoiceNumber } };
  } catch (err) {
    console.error("[checkoutAction]", err);
    return { success: false, error: "Gagal membuat invoice. Coba lagi." };
  }
}

// ─── submitPaymentProofAction ─────────────────────────────────────────────────
// Customer upload bukti bayar → payment status jadi 'submitted'

export async function submitPaymentProofAction(
  slug: string,
  invoiceId: string,
  data: {
    amount:       number;   // WAJIB — nominal yang customer klaim sudah ditransfer, lihat docs/arsitektur-billing.md § "Nominal Pembayaran Terlihat + Bisa Diedit"
    method:       "cash" | "transfer" | "qris";
    payerName?:   string;
    payerBank?:   string;
    transferDate?: string;
    proofUrl?:    string;
    notes?:       string;
  }
): Promise<ActionResult<{ paymentId: string }>> {
  // Publik tanpa login: batasi laju (tiap kiriman memicu notifikasi), dan bukti hanya boleh URL http(s)
  const ip = getClientIpFromHeaders(await headers());
  if (!checkRateLimit(`bukti:${ip}`, 30, 10 * 60_000).allowed)
    return { success: false, error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
  if (data.proofUrl && !isSafeExternalUrl(data.proofUrl)) return { success: false, error: "Alamat bukti transfer tidak valid." };

  await lapseUnpaidTicketInvoices(slug);

  try {
    if (!Number.isFinite(data.amount) || data.amount <= 0)
      return { success: false, error: "Nominal transfer harus lebih dari 0." };

    const tenantDb = createTenantDb(slug);
    const { db: tdb, schema } = tenantDb;

    // Guard "sudah waiting_verification" DI LUAR transaction hanya early-exit UX cepat —
    // jaminan korektnes yang sebenarnya ada di guard KEDUA di dalam transaction setelah lock
    // (pola sama dengan checkoutAction/confirmInvoicePaymentAction — lihat lesson CLAUDE.md
    // "guard sudah ada sebelumnya WAJIB diulang di dalam transaction setelah lock").
    type TxResult =
      | { error: string }
      | { paymentId: string; customerName: string; customerPhone: string | null; customerEmail: string | null;
          invoiceNumber: string; amount: number; installmentPlanId: string | null };

    const txResult: TxResult = await tdb.transaction(async (tx) => {
      const [lockedInv] = await tx
        .select({ id: schema.invoices.id, customerName: schema.invoices.customerName,
                  customerPhone: schema.invoices.customerPhone,
                  customerEmail: schema.invoices.customerEmail,
                  total: schema.invoices.total, paidAmount: schema.invoices.paidAmount,
                  uniqueCode: schema.invoices.uniqueCode,
                  invoiceNumber: schema.invoices.invoiceNumber, status: schema.invoices.status,
                  installmentPlanId: schema.invoices.installmentPlanId })
        .from(schema.invoices)
        .where(sql`${schema.invoices.id} = ${invoiceId} FOR UPDATE`)
        .limit(1);

      if (!lockedInv) return { error: "Invoice tidak ditemukan." };
      if (lockedInv.status === "paid")      return { error: "Invoice sudah lunas." };
      if (lockedInv.status === "cancelled") return { error: "Invoice sudah dibatalkan." };
      if (lockedInv.status === "waiting_verification")
        return { error: "Bukti pembayaran Anda sedang diverifikasi admin. Mohon tunggu, tidak perlu kirim ulang." };

      // Cek masih ada sisa tagihan (bukan menentukan nominal payment — itu dari data.amount,
      // lihat docs/arsitektur-billing.md § "Nominal Pembayaran Terlihat + Bisa Diedit").
      // Wajib sertakan kode unik di amountDue — lihat lesson CLAUDE.md § Kode Unik Transaksi.
      const amountDue = parseFloat(String(lockedInv.total)) + (lockedInv.uniqueCode ?? 0);
      const remaining = amountDue - parseFloat(String(lockedInv.paidAmount));
      if (remaining <= 0) return { error: "Invoice sudah lunas." };

      const payNumber = await generateFinancialNumber({ ...tenantDb, db: tx as unknown as typeof tenantDb.db }, "payment");

      const [payment] = await tx
        .insert(schema.payments)
        .values({
          number:       payNumber,
          sourceType:   "invoice",
          sourceId:     invoiceId,
          amount:       data.amount.toFixed(2),
          uniqueCode:   0,
          method:       data.method,
          status:       "submitted",
          transferDate: data.transferDate ?? null,
          proofUrl:     data.proofUrl ?? null,
          payerName:    data.payerName?.trim() ?? lockedInv.customerName,
          payerBank:    data.payerBank?.trim() ?? null,
          payerNote:    data.notes?.trim() ?? null,
          submittedAt:  new Date(),
        })
        .returning({ id: schema.payments.id });

      // Link ke invoice
      await tx.insert(schema.invoicePayments).values({
        invoiceId,
        paymentId: payment.id,
        amount:    data.amount.toFixed(2),
      });

      // Update status invoice → waiting_verification
      await tx
        .update(schema.invoices)
        .set({ status: "waiting_verification", updatedAt: new Date() })
        .where(eq(schema.invoices.id, invoiceId));

      return {
        paymentId:         payment.id,
        customerName:      lockedInv.customerName,
        customerPhone:     lockedInv.customerPhone,
        customerEmail:     lockedInv.customerEmail,
        invoiceNumber:     lockedInv.invoiceNumber,
        amount:            data.amount,
        installmentPlanId: lockedInv.installmentPlanId,
      };
    });

    if ("error" in txResult) return { success: false, error: txResult.error };

    const inv = { customerName: txResult.customerName, customerPhone: txResult.customerPhone, customerEmail: txResult.customerEmail,
                   invoiceNumber: txResult.invoiceNumber };
    const submittedAmount = txResult.amount;
    const payment          = { id: txResult.paymentId };

    void notifyWa({
      slug, tenantDb, event: "payment_submitted",
      phone: inv.customerPhone,
      email: inv.customerEmail,
      vars: {
        name:          inv.customerName,
        invoiceNumber: inv.invoiceNumber,
        amount:        waRupiah(submittedAmount),
      },
    });

    // Tambahan khusus cicilan — TIDAK menggantikan payment_submitted di atas.
    if (txResult.installmentPlanId) {
      const invoiceUrl = await waAppUrl(slug, `/invoice/${invoiceId}`);
      void notifyWa({
        slug, tenantDb, event: "installment_payment_submitted",
        phone: inv.customerPhone,
        email: inv.customerEmail,
        vars: {
          name:          inv.customerName,
          invoiceNumber: inv.invoiceNumber,
          amount:        waRupiah(submittedAmount),
          invoiceUrl,
        },
      });
    }

    // Notifikasi terpisah untuk item donasi di invoice ini (invoice bisa campur
    // produk+tiket+donasi) — "Donasi Diterima" mengucap terima kasih per campaign,
    // di luar payment_submitted generik di atas.
    const donationItems = await tdb
      .select({ name: schema.invoiceItems.name, total: schema.invoiceItems.total })
      .from(schema.invoiceItems)
      .where(and(
        eq(schema.invoiceItems.invoiceId, invoiceId),
        eq(schema.invoiceItems.itemType, "donation"),
      ));

    for (const item of donationItems) {
      void notifyWa({
        slug, tenantDb, event: "donation_received",
        phone: inv.customerPhone,
        email: inv.customerEmail,
        vars: {
          name:         inv.customerName,
          campaignName: item.name,
          amount:       waRupiah(item.total),
        },
      });
    }

    return { success: true, data: { paymentId: payment.id } };
  } catch (err) {
    console.error("[submitPaymentProofAction]", err);
    return { success: false, error: "Gagal mengirim konfirmasi pembayaran." };
  }
}

// ─── convertInvoiceToInstallmentAction (public) ───────────────────────────────
// Ubah invoice yang SUDAH ADA (dibuat via alur checkout normal, tidak berubah) menjadi
// cicilan — analog diskon/kupon: transformasi metode PEMBAYARAN, bukan jalur pendaftaran
// terpisah. Lihat docs/arsitektur-billing.md § "Program Cicilan — Konversi Invoice".
//
// Boleh dipanggil kapan saja selama invoice belum lunas — TERMASUK setelah sudah ada
// partial payment. Total selalu dipecah dari invoice.total yang SEBENARNYA (bukan
// plan.totalAmount, yang cuma saran tampilan admin saat program dibuat) — lihat keputusan
// dikunci di plan cicilan. Kalau invoice sudah pernah dibayar sebagian sebelum konversi,
// settleInstallmentSchedules dijalankan sekali pakai paidAmount saat ini, otomatis
// menandai termin awal lunas dari histori pembayaran itu.

export async function convertInvoiceToInstallmentAction(
  slug: string,
  invoiceId: string,
  planId: string,
): Promise<ActionResult<void>> {
  try {
    const tenantDb = createTenantDb(slug);
    const { db: tdb, schema } = tenantDb;
    const tenantTimezone = await getTenantTimezone(tenantDb);

    type TxResult =
      | { error: string }
      | {
          firstDueDate:      string;
          customerName:      string | null;
          customerPhone:     string | null;
          customerEmail:     string | null;
          invoiceNumber:     string;
          perTermAmount:     number;
          remaining:         number;
          installmentCount:  number;
          intervalDays:      number;
        };

    const txResult: TxResult = await tdb.transaction(async (tx) => {
      const [lockedInv] = await tx
        .select()
        .from(schema.invoices)
        .where(sql`${schema.invoices.id} = ${invoiceId} FOR UPDATE`)
        .limit(1);

      if (!lockedInv) return { error: "Invoice tidak ditemukan." };
      if (lockedInv.status === "paid")
        return { error: "Invoice sudah lunas, tidak bisa diubah jadi cicilan." };
      if (lockedInv.status === "cancelled")
        return { error: "Invoice sudah dibatalkan." };
      if (lockedInv.installmentPlanId)
        return { error: "Invoice ini sudah menjadi cicilan." };

      const [plan] = await tx
        .select()
        .from(schema.installmentPlans)
        .where(eq(schema.installmentPlans.id, planId))
        .limit(1);
      if (!plan) return { error: "Program cicilan tidak ditemukan." };
      if (!plan.isActive || !plan.isPublished)
        return { error: "Program cicilan sedang tidak tersedia." };
      if (plan.installmentCount < 2)
        return { error: "Program cicilan belum dikonfigurasi dengan benar." };

      // Re-cek eligibility DI DALAM lock — jangan cuma percaya hasil eligibility-check
      // sebelumnya di halaman (pola lock+guard yang berulang di project ini).
      if (plan.sourceType === "event" && plan.sourceId) {
        const [matchedItem] = await tx
          .select({ id: schema.invoiceItems.id })
          .from(schema.invoiceItems)
          .where(
            and(
              eq(schema.invoiceItems.invoiceId, invoiceId),
              eq(schema.invoiceItems.itemType, "ticket"),
              eq(schema.invoiceItems.itemId, plan.sourceId)
            )
          )
          .limit(1);
        if (!matchedItem)
          return { error: "Program cicilan ini tidak berlaku untuk invoice ini." };
      }

      // SELALU total invoice yang sebenarnya — bukan plan.totalAmount (keputusan dikunci,
      // menghindari skenario harga tiket berubah sejak program dibuat).
      const total     = parseFloat(String(lockedInv.total));
      const paidSoFar = parseFloat(String(lockedInv.paidAmount));
      const perTerm   = Math.round(total / plan.installmentCount);
      const lastTerm  = total - perTerm * (plan.installmentCount - 1); // serap sisa pembulatan

      // "Hari ini" WAJIB dihitung dari kalender timezone TENANT (bukan hardcode WIB, bukan
      // `new Date().toISOString()` mentah — itu UTC, bisa geser tanggal). Lihat
      // lib/tenant-timezone.ts untuk detail alasan + implementasi anchorTodayUtc().
      const today = anchorTodayUtc(tenantTimezone);

      const paymentSettings   = await getSettings({ ...tenantDb, db: tx as unknown as typeof tenantDb.db }, "payment");
      const uniqueCodeEnabled = paymentSettings["unique_code_enabled"] === true;

      const pickedCodes = new Set<number>();
      const scheduleRows: Array<{
        invoiceId: string; installmentPlanId: string; termNumber: number;
        dueDate: string; amount: string; uniqueCode: number | null;
      }> = [];

      for (let i = 0; i < plan.installmentCount; i++) {
        const termNumber = i + 1;
        const dueDate = new Date(today);
        dueDate.setUTCDate(dueDate.getUTCDate() + plan.intervalDays * i);

        let code: number | null = null;
        if (uniqueCodeEnabled) {
          const generated = await generateInstallmentScheduleCode({ ...tenantDb, db: tx as unknown as typeof tenantDb.db }, pickedCodes);
          if (generated > 0) { code = generated; pickedCodes.add(generated); }
        }

        scheduleRows.push({
          invoiceId,
          installmentPlanId: plan.id,
          termNumber,
          dueDate:    dueDate.toISOString().slice(0, 10),
          amount:     (termNumber === plan.installmentCount ? lastTerm : perTerm).toFixed(2),
          uniqueCode: code,
        });
      }

      await tx.insert(schema.installmentSchedules).values(scheduleRows);

      // uniqueCode invoice-level di-nolkan — begitu cicilan aktif, "bayar sekali lunas
      // total+kode" tidak lagi berlaku (digantikan kode PER TERMIN di atas). Tanpa ini,
      // amountDue (= total + uniqueCode lama) di confirmInvoicePaymentAction/
      // verifySubmittedPaymentAction TIDAK PERNAH tercapai oleh sum(term.amount) yang cuma
      // = total — invoice macet permanen di status "partial" walau semua termin lunas
      // (event tidak pernah confirmed, dan notifikasi pelunasan standar tidak pernah kirim).
      await tx
        .update(schema.invoices)
        .set({
          installmentPlanId: plan.id,
          dueDate:            scheduleRows[0].dueDate,
          uniqueCode:          0,
          updatedAt:          new Date(),
        })
        .where(eq(schema.invoices.id, invoiceId));

      // Kalau sudah ada partial payment sebelum konversi — auto-lunas-kan termin awal.
      if (paidSoFar > 0) {
        await settleInstallmentSchedules(tx, schema, invoiceId, paidSoFar, null);
      }

      return {
        firstDueDate:     scheduleRows[0].dueDate,
        customerName:     lockedInv.customerName,
        customerPhone:    lockedInv.customerPhone,
        customerEmail:    lockedInv.customerEmail,
        invoiceNumber:    lockedInv.invoiceNumber,
        perTermAmount:    perTerm,
        remaining:        total - paidSoFar,
        installmentCount: plan.installmentCount,
        intervalDays:     plan.intervalDays,
      };
    });

    if ("error" in txResult) return { success: false, error: txResult.error };

    revalidatePath(`/${slug}/invoice/${invoiceId}`);
    revalidatePath(`/app/${slug}/finance/billing/invoice/${invoiceId}`);

    if (txResult.customerPhone || txResult.customerEmail) {
      const invoiceUrl = await waAppUrl(slug, `/invoice/${invoiceId}`);
      void notifyWa({
        slug,
        tenantDb,
        event: "installment_converted",
        phone: txResult.customerPhone,
        email: txResult.customerEmail,
        vars: {
          name:             txResult.customerName ?? "Pelanggan",
          invoiceNumber:    txResult.invoiceNumber,
          installmentCount: String(txResult.installmentCount),
          intervalDays:     String(txResult.intervalDays),
          perTermAmount:    waRupiah(txResult.perTermAmount),
          remaining:        waRupiah(txResult.remaining),
          dueDate:          txResult.firstDueDate,
          invoiceUrl,
        },
      });
    }

    return { success: true, data: undefined };
  } catch (err) {
    console.error("[convertInvoiceToInstallmentAction]", err);
    return { success: false, error: "Gagal mengubah invoice menjadi cicilan." };
  }
}

// ─── getCartCountAction ───────────────────────────────────────────────────────
// Hanya mengembalikan jumlah item di keranjang — ringan, untuk badge di header

export async function getCartCountAction(slug: string): Promise<number> {
  try {
    const token = await getSessionToken();
    if (!token) return 0;

    const { db: tenantDb, schema } = createTenantDb(slug);

    const [cart] = await tenantDb
      .select({ id: schema.carts.id, expiresAt: schema.carts.expiresAt })
      .from(schema.carts)
      .where(eq(schema.carts.sessionToken, token))
      .limit(1);

    if (!cart || cart.expiresAt <= new Date()) return 0;

    const [{ count }] = await tenantDb
      .select({ count: sql<number>`cast(sum(${schema.cartItems.quantity}) as int)` })
      .from(schema.cartItems)
      .where(eq(schema.cartItems.cartId, cart.id));

    return count ?? 0;
  } catch {
    return 0;
  }
}
