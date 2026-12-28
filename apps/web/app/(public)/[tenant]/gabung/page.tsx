import { redirect }      from "next/navigation";
import { donationChoices } from "@/lib/donation-rules";
import { headers, cookies } from "next/headers";
import { eq, and }       from "drizzle-orm";
import { auth }          from "@/lib/auth";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { db, tenants, tenantMemberships, createTenantDb, getSetting, getSettings, mergeVariationPrices, resolveSellingPrice, isMemberPriceEligible, toPublicPriceFields } from "@jalajogja/db";
import { resolveViewerTier } from "@/lib/session-type.server";
import { getAkunIdentity } from "@/lib/akun-identity";
import {
  checkMemberEligibility, MEMBER_ELIGIBILITY_LABELS, memberEligibilityFixHref,
} from "@/lib/member-eligibility";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { enabledModuleList, resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { hasPaymentRequirement, isRequirementSatisfied } from "@/lib/membership-config";
import type { MembershipConfigData } from "../../../(dashboard)/app/[tenant]/settings/actions";
import { resolveForumJoinProgress } from "@/lib/forum-join-progress.server";
import { recordForumIntent } from "@/lib/onboarding.server";
import { JoinForumButton } from "./join-forum-button";
import { ClaimExistingPaymentCard } from "./claim-existing-payment-card";
import { GabungItemWidget } from "./gabung-item-widget";
import { GabungCheckoutButton } from "./gabung-checkout-button";
import { CheckCircle2, ArrowRight, Info } from "lucide-react";
import { resolveMediaUrl } from "@/lib/minio";
import type { ProductVariationData, AttributeGroup, ViewerImage } from "@/components/toko/public/product-detail-client";

// Sama dengan produk/page.tsx & keranjang/page.tsx — images JSONB sudah berisi URL penuh
// (dari MediaPicker), tidak perlu publicUrl() lagi. Prioritas variant persegi (square) dulu.
function extractCoverUrl(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const first = images[0] as { url?: string; variants?: Record<string, string> | null };
  return first.variants?.["square"] ?? first.variants?.["square-large"] ?? first.url ?? null;
}

type Params = Promise<{ tenant: string }>;

export const metadata = { robots: { index: false, follow: false } };

export default async function GabungPage({ params }: { params: Params }) {
  const { tenant: slug } = await params;
  const hdrs    = await headers();
  const baseUrl = await resolveBaseUrl(slug);

  const session = await auth.api.getSession({ headers: hdrs });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/gabung`);

  const [tenantRow] = await db
    .select({ id: tenants.id, name: tenants.name, tenantType: tenants.tenantType })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  // Bukan tenant forum — halaman ini tidak relevan di sini.
  if (!tenantRow || tenantRow.tenantType !== "forum") redirect(`${baseUrl}/akun`);

  const identity = await getAkunIdentity(session.user.id);
  if (!identity || identity.type !== "member" || !identity.memberId) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">Khusus Anggota IKPM</h1>
          <p className="text-sm text-muted-foreground">
            Hanya anggota IKPM yang punya profil alumni yang bisa bergabung ke forum ini.
            Akun publik tidak bisa mendaftar sebagai anggota forum.
          </p>
          <a href={`${baseUrl}/akun`} className="btn btn-outline-dark btn-md">
            ← Kembali ke Akun
          </a>
        </div>
      </div>
    );
  }

  const [membershipRow] = await db
    .select({ forumStatus: tenantMemberships.forumStatus })
    .from(tenantMemberships)
    .where(and(
      eq(tenantMemberships.tenantId, tenantRow.id),
      eq(tenantMemberships.memberId, identity.memberId),
    ))
    .limit(1);

  const alreadyMember = membershipRow?.forumStatus === "active";

  if (alreadyMember) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-4 text-center">
          <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
          <h1 className="text-2xl font-bold">Anda Sudah Bergabung</h1>
          <p className="text-sm text-muted-foreground">
            Anda sudah terdaftar sebagai anggota <strong>{tenantRow.name}</strong>.
          </p>
          <a href={`${baseUrl}/akun`} className="btn btn-primary btn-md">
            Kembali ke Akun
          </a>
        </div>
      </div>
    );
  }

  const tenantDb = createTenantDb(slug);

  // Membuka /gabung = klik Gabung → calon anggota forum (popup panduan jadi wajib)
  await recordForumIntent(slug, identity.memberId);

  // Eligibility dipersempit ke modul ekosistem yang aktif untuk tenant forum ini
  // (lib/ekosistem-modules.ts) — dipakai juga di memberEligibilityFixHref di bawah supaya
  // link "Lengkapi Data" tidak mengarah ke modul yang justru dimatikan tenant ini.
  const enabledModulesConfig = await getEnabledEkosistemModules(tenantDb);
  const enabledModulesArr    = enabledModuleList(enabledModulesConfig);
  const eligibility = await checkMemberEligibility(identity.memberId, enabledModulesArr);
  // Label custom nama modul (2026-08-07, /members/pengaturan/direktori).
  const moduleLabels = await getEkosistemModuleLabels(tenantDb);

  // Langkah pendaftaran (sumber kebenaran sama dengan overlay /akun). Juga mengaktifkan otomatis
  // kalau pembayaran berflag sudah lunas dan data kini lengkap.
  const progress = await resolveForumJoinProgress({
    slug, tenantId: tenantRow.id, tenantDb,
    memberId: identity.memberId, enabledModules: enabledModulesConfig,
  });
  if (progress.stage === "active") redirect(`${baseUrl}/akun`);
  if (progress.stage === "awaiting_approval") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">Menunggu Persetujuan</h1>
          <p className="text-sm text-muted-foreground">
            Pendaftaran Anda di <strong>{tenantRow.name}</strong> sudah lengkap dan sedang menunggu
            persetujuan pengurus. Anda akan mendapat kabar begitu disetujui.
          </p>
          <a href={`${baseUrl}/akun`} className="btn btn-outline-dark btn-md">← Kembali ke Akun</a>
        </div>
      </div>
    );
  }
  if (progress.stage === "suspended" || progress.stage === "rejected") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-bold">
            {progress.stage === "suspended" ? "Keanggotaan Ditangguhkan" : "Pendaftaran Tidak Disetujui"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {progress.stage === "suspended"
              ? <>Keanggotaan Anda di <strong>{tenantRow.name}</strong> sedang ditangguhkan.</>
              : <>Pendaftaran Anda di <strong>{tenantRow.name}</strong> tidak disetujui.</>}{" "}
            Silakan hubungi pengurus untuk informasi lebih lanjut.
          </p>
          <a href={`${baseUrl}/akun`} className="btn btn-outline-dark btn-md">← Kembali ke Akun</a>
        </div>
      </div>
    );
  }

  // Konfigurasi forum (info pendaftaran + syarat iuran opsional) — dibaca selalu, terlepas
  // status eligibility, karena teks info organisasi relevan ditampilkan ke semua calon
  // anggota. Lihat docs/arsitektur-gabung-forum.md § "Redesain /gabung".
  const { db: tdb, schema } = tenantDb;
  const [config, generalSettings] = await Promise.all([
    getSetting<MembershipConfigData>(tenantDb, "membership_config", "forum"),
    getSettings(tenantDb, "general"),
  ]);
  const registrationInfo = config?.registrationInfo?.trim() || null;
  const logoUrl = (generalSettings.logo_url as string | undefined) || null;

  const anyRequired = hasPaymentRequirement(config);

  type ProductWidgetData = {
    productId: string; name: string; coverUrl: string | null;
    productType: "simple" | "variable"; unitPrice: number; alreadyInCart: boolean;
    variationData?: { variations: ProductVariationData[]; attrGroups: AttributeGroup[]; images: ViewerImage[] };
  };
  type CampaignWidgetData = {
    campaignId: string; title: string; coverUrl: string | null; amounts: number[]; fixed: number | null; alreadyInCart: boolean;
  };

  let productWidget:  ProductWidgetData  | null = null;
  let campaignWidget: CampaignWidgetData | null = null;
  let productRelevantIds = new Set<string>();

  if (eligibility.eligible && config) {
    if (config.requiredProductId) {
      const [p] = await tdb
        .select({
          id: schema.products.id, name: schema.products.name, images: schema.products.images,
          productType: schema.products.productType, price: schema.products.price,
          publicPrice: schema.products.publicPrice, memberPrice: schema.products.memberPrice,
          memberPriceTenantOnly: schema.products.memberPriceTenantOnly,
          attributeGroups: schema.products.attributeGroups,
        })
        .from(schema.products)
        .where(eq(schema.products.id, config.requiredProductId))
        .limit(1);

      if (p) {
        // Tier harga pembeli — sama dengan yang dipakai checkoutAction (resolveViewerTier), supaya
        // harga yang tampil di /gabung = harga yang ditagih. Lihat docs/arsitektur-product.md.
        const viewer = await resolveViewerTier(session.user.id, slug);
        const memberEligible = isMemberPriceEligible(viewer, p.memberPriceTenantOnly);
        const isVariable = p.productType === "variable";
        let variationData: ProductWidgetData["variationData"];

        if (isVariable) {
          const vrows = await tdb
            .select({
              id: schema.productVariations.id, sku: schema.productVariations.sku,
              price: schema.productVariations.price, publicPrice: schema.productVariations.publicPrice,
              memberPrice: schema.productVariations.memberPrice, stock: schema.productVariations.stock,
              images: schema.productVariations.images, attributeCombo: schema.productVariations.attributeCombo,
              isActive: schema.productVariations.isActive,
            })
            .from(schema.productVariations)
            .where(and(
              eq(schema.productVariations.productId, p.id),
              eq(schema.productVariations.isActive, true),
            ))
            .orderBy(schema.productVariations.createdAt);

          const variations: ProductVariationData[] = vrows.map((v) => {
            // Tiga field harga ikut produk induk kalau kosong. Harga Anggota dibuang (null) kalau
            // pembeli tidak berhak (flag "khusus anggota tenant" + bukan anggota tenant ini), supaya
            // popup (memberPrice ?? publicPrice ?? price) selalu konsisten dengan checkout.
            const m = mergeVariationPrices(
              { price: p.price, publicPrice: p.publicPrice, memberPrice: p.memberPrice },
              { price: v.price, publicPrice: v.publicPrice, memberPrice: v.memberPrice },
            );
            return {
              id: v.id, sku: v.sku ?? null,
              ...toPublicPriceFields(m),
              // Harga Anggota dibuang kalau pembeli tidak berhak (flag khusus anggota tenant)
              memberPrice: memberEligible ? toPublicPriceFields(m).memberPrice : null,
              stock: v.stock,
              images: (Array.isArray(v.images) ? v.images : []) as ProductVariationData["images"],
              attributeCombo: (v.attributeCombo ?? {}) as Record<string, string>,
              isActive: v.isActive,
            };
          });

          productRelevantIds = new Set(variations.map((v) => v.id));

          const rawImages = Array.isArray(p.images) ? p.images as Array<{
            id: string; url: string; variants?: Record<string, string> | null; alt: string;
          }> : [];

          variationData = {
            variations,
            attrGroups: (p.attributeGroups ?? []) as AttributeGroup[],
            images: rawImages.map((img) => ({ id: img.id, url: img.url, variants: img.variants, alt: img.alt })),
          };
        }

        productRelevantIds.add(p.id);

        productWidget = {
          productId: p.id, name: p.name, coverUrl: extractCoverUrl(p.images),
          productType: (p.productType ?? "simple") as "simple" | "variable",
          unitPrice: resolveSellingPrice(p, viewer, p.memberPriceTenantOnly),
          alreadyInCart: false, // dihitung di bawah setelah cartRows tersedia
          variationData,
        };
      }
    }

    if (config.requiredCampaignId) {
      const [c] = await tdb
        .select({ title: schema.campaigns.title, coverId: schema.campaigns.coverId, defaultAmount: schema.campaigns.defaultAmount })
        .from(schema.campaigns)
        .where(eq(schema.campaigns.id, config.requiredCampaignId))
        .limit(1);
      if (c) {
        let coverUrl: string | null = null;
        if (c.coverId) {
          const [m] = await tdb
            .select({ path: schema.media.path, variants: schema.media.variants })
            .from(schema.media)
            .where(eq(schema.media.id, c.coverId))
            .limit(1);
          if (m) coverUrl = resolveMediaUrl(slug, m.path, m.variants as Record<string, string> | null, ["square", "square-large", "large", "original"]);
        }
        const donasiSettings = await getSettings(tenantDb, "donasi");
        const dc = donasiSettings.donation_config as { recommended_amounts?: number[] } | undefined;
        campaignWidget = {
          campaignId: config.requiredCampaignId, title: c.title, coverUrl,
          ...donationChoices(dc?.recommended_amounts ?? [10000, 25000, 50000, 100000], c.defaultAmount),
          alreadyInCart: false,
        };
      }
    }
  }

  // Cek "sudah di cart?" — query langsung ke cart_items milik session cart aktif (bukan lewat
  // getCartAction/CartItem, yang tidak expose forGabungRegistration).
  let productInCart  = false;
  let campaignInCart = false;

  if (productWidget || campaignWidget) {
    const cookieStore = await cookies();
    const token = cookieStore.get("cart_session")?.value ?? null;

    if (token) {
      const cartRows = await tdb
        .select({
          itemType: schema.cartItems.itemType, itemId: schema.cartItems.itemId,
          forGabungRegistration: schema.cartItems.forGabungRegistration,
        })
        .from(schema.cartItems)
        .innerJoin(schema.carts, eq(schema.carts.id, schema.cartItems.cartId))
        .where(eq(schema.carts.sessionToken, token));

      productInCart = cartRows.some((r) =>
        r.itemType === "product" && r.forGabungRegistration && r.itemId && productRelevantIds.has(r.itemId));
      campaignInCart = cartRows.some((r) =>
        r.itemType === "donation" && r.forGabungRegistration && r.itemId === config?.requiredCampaignId);
    }
  }

  if (productWidget)  productWidget.alreadyInCart  = productInCart;
  if (campaignWidget) campaignWidget.alreadyInCart = campaignInCart;

  const canProceed = config ? isRequirementSatisfied(config, { product: productInCart, campaign: campaignInCart }) : true;
  const hasSupportOption = !!productWidget || !!campaignWidget;

  // Komitmen cart (WAJIB atau tidak, tidak relevan) selalu menahan aktivasi sampai bayar —
  // begitu user menambahkan item apa pun via GabungItemWidget, alur join-gratis tidak boleh
  // dipakai lagi, terlepas admin mewajibkannya atau tidak. Lihat docs/arsitektur-gabung-forum.md
  // § "Koreksi: Komitmen Cart Selalu Menahan Aktivasi Sampai Bayar".
  const hasCartCommitment = productInCart || campaignInCart;
  const useCheckoutFlow   = anyRequired || hasCartCommitment;

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Daftar Menjadi Anggota</h1>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={tenantRow.name}
              className="mx-auto mt-2 h-16 w-16 rounded-full border-4 border-background object-cover shadow-md ring-4 ring-primary/10"
            />
          ) : (
            <p className="text-lg font-semibold text-primary mt-1">{tenantRow.name}</p>
          )}
        </div>

        {registrationInfo && (
          <div className="rounded-2xl border border-border bg-gradient-to-b from-primary/[0.04] to-transparent p-5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
              <Info className="h-3.5 w-3.5" />
              Tentang {tenantRow.name}
            </div>
            <div className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
              {registrationInfo}
            </div>
          </div>
        )}

        {eligibility.eligible ? (
          <div className="space-y-4">
            {progress.invoiceId && (
              <div className="rounded-2xl border border-border bg-primary/[0.04] p-4 text-sm space-y-2">
                <p>
                  {progress.stage === "awaiting_confirmation"
                    ? "Bukti pembayaran Anda sudah kami terima dan menunggu konfirmasi pengurus."
                    : "Anda masih punya pembayaran yang belum diselesaikan untuk bergabung."}
                </p>
                <a href={`${baseUrl}/invoice/${progress.invoiceId}`} className="btn btn-outline-dark btn-sm">
                  {progress.stage === "awaiting_confirmation" ? "Lihat Invoice" : "Lanjutkan Pembayaran →"}
                </a>
              </div>
            )}
            {progress.claim && (
              <ClaimExistingPaymentCard
                slug={slug}
                tenantName={tenantRow.name}
                hasProduct={progress.claim.hasProduct}
                hasCampaign={progress.claim.hasCampaign}
                satisfiedAfterClaim={progress.claim.satisfiedAfterClaim}
              />
            )}
            {useCheckoutFlow ? (
              <div className="space-y-4">
                <GabungItemWidget
                  tenantSlug={slug}
                  required={anyRequired}
                  product={productWidget}
                  campaign={campaignWidget}
                />
                {!anyRequired && (
                  <p className="text-xs text-muted-foreground text-center">
                    Karena Anda menambahkan dukungan di atas, keanggotaan akan aktif otomatis
                    setelah pembayaran selesai.
                  </p>
                )}
                <GabungCheckoutButton slug={slug} baseUrl={baseUrl} canProceed={canProceed} />
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">
                  Data Anda sudah lengkap. Klik tombol di bawah untuk bergabung.
                </p>
                {hasSupportOption && (
                  <GabungItemWidget
                    tenantSlug={slug}
                    required={false}
                    product={productWidget}
                    campaign={campaignWidget}
                  />
                )}
                {/* JoinForumButton WAJIB jadi elemen paling terakhir di branch ini — bar fixed
                    mobile-nya sendiri (self-contained spacer) hanya menjamin konten TIDAK
                    ketutupan kalau tidak ada konten lain dirender SETELAHNYA. Lihat
                    docs/arsitektur-mobile-shell.md § spacer. */}
                <JoinForumButton slug={slug} baseUrl={baseUrl} tenantName={tenantRow.name} />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground text-center">
              Anda harus melengkapi data berikut sebelum dapat mendaftar menjadi anggota{" "}
              <strong>{tenantRow.name}</strong>:
            </p>
            <ul className="space-y-2 rounded-xl border border-border p-4">
              {eligibility.missing.map((field) => {
                // "directory" + sudah mulai isi salah satu modul (belum lengkap) — tunjuk
                // modul itu spesifik ("Data Usaha Anda (belum lengkap)"), bukan label generik
                // "pilih salah satu" yang menyuruh mereka memilih ulang dari awal.
                const label = field !== "directory"
                  ? MEMBER_ELIGIBILITY_LABELS[field]
                  : eligibility.directoryIncompleteModule
                    ? `Data ${resolveEkosistemModuleLabel(eligibility.directoryIncompleteModule, moduleLabels)} Anda (belum lengkap)`
                    : `Data ${enabledModulesArr.map((m) => resolveEkosistemModuleLabel(m, moduleLabels)).join(" / ")} (minimal salah satu)`;
                return (
                  <li key={field}>
                    <a
                      href={memberEligibilityFixHref(field, baseUrl, enabledModulesArr, eligibility.directoryIncompleteModule)}
                      className="flex items-center justify-between gap-2 text-sm hover:text-primary transition-colors"
                    >
                      <span>{label}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </a>
                  </li>
                );
              })}
            </ul>
            <a href={`${baseUrl}/akun`} className="btn btn-ghost btn-md btn-full">
              ← Kembali ke Akun
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
