import { notFound }                from "next/navigation";
import { TrackEvent } from "@/components/website/public/track-event";
import { getSeoExtras } from "@/lib/seo-extras.server";
import { JsonLd } from "@/components/seo/json-ld";
import { productLd, breadcrumbLd } from "@/lib/structured-data";
import { tiptapToPlainText } from "@/lib/seo";
import { producerActiveSql } from "@jalajogja/db";
import { eq, desc, and, inArray } from "drizzle-orm";
import { resolveVariantPriceRanges } from "@/lib/product-variation-price.server";
import { resolveViewerTier } from "@/lib/session-type.server";
import { createTenantDb, db, tenants, members, memberBusinesses, getSettings, getAvailableStock, mergeVariationPrices, resolveSellingPrice, publicSellingPrice, toPublicPriceFields } from "@jalajogja/db";
import { auth }                   from "@/lib/auth";
import { headers }                from "next/headers";
import { demoteH1, renderBody }             from "@/lib/letter-render";
import { ProductDetailClient }    from "@/components/toko/public/product-detail-client";
import { ProductArchiveCards }    from "@/components/website/public/product-cards/product-archive-cards";
import type { ProductCardData, SessionType } from "@/lib/product-card-templates";
import { PRODUCT_ARCHIVE_CARD_DESIGN_IDS, type ProductArchiveCardDesignId } from "@/lib/product-archive-card-designs";
import type { Metadata }          from "next";
import type { ProductVariationData, AttributeGroup, ViewerImage } from "@/components/toko/public/product-detail-client";
import { ChevronRight }           from "lucide-react";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getPublicNavMenu } from "@/lib/get-public-nav-menu";
import { isActiveTenant } from "@/lib/tenant-active";

export const revalidate = 60;

type Params = Promise<{ tenant: string; productSlug: string }>;

function extractCover(images: unknown): { coverUrl: string | null; coverVariants: Record<string, string> | null } {
  if (!Array.isArray(images) || images.length === 0) return { coverUrl: null, coverVariants: null };
  const first = images[0] as { url?: string; variants?: Record<string, string> | null };
  return { coverUrl: first.variants?.["square-large"] ?? first.url ?? null, coverVariants: first.variants ?? null };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug, productSlug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const [base] = await Promise.all([getTenantSeoBase(slug)]);

  const tenantClient             = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;
  const [product] = await tenantDb
    .select({ name: schema.products.name, metaTitle: schema.products.metaTitle, metaDesc: schema.products.metaDesc, description: schema.products.description, images: schema.products.images })
    .from(schema.products)
    .where(and(eq(schema.products.slug, productSlug), eq(schema.products.status, "active"), producerActiveSql(schema)))
    .limit(1);

  if (!product) return {};
  const firstImg = Array.isArray(product.images) && product.images.length > 0
    ? (product.images[0] as { variants?: Record<string, string>; url?: string })
    : null;
  const ogImage = firstImg?.variants?.["large"] ?? firstImg?.variants?.["original"] ?? firstImg?.url ?? base.shareImage;
  return buildMetadata({
    title:       product.metaTitle ?? product.name,
    description: product.metaDesc || product.description,
    siteName:    base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    canonicalUrl: `${base.baseUrl}/produk/${productSlug}`,
    ogImageUrl:  ogImage,
    ogType:      "article",
    ...(await getSeoExtras(slug, "products", productSlug)),
  });
}

export default async function ProdukDetailPage({
  params, searchParams,
}: {
  params: Params;
  searchParams: Promise<{ forGabung?: string }>;
}) {
  const { tenant: slug, productSlug } = await params;
  const { forGabung } = await searchParams;
  // Penanda "niat bayar untuk daftar forum" dari /gabung — lihat
  // docs/arsitektur-backbone-ikpm.md § "Pemisahan Donasi vs Registrasi Forum".
  const isForGabungRegistration = forGabung === "1";

  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  if (!tenant?.isActive) notFound();

  const session     = await auth.api.getSession({ headers: await headers() });
  const sessionType = await resolveViewerTier(session?.user?.id, slug);

  const tenantClient             = createTenantDb(slug);
  const { db: tenantDb, schema } = tenantClient;

  // ── Fetch produk ──────────────────────────────────────────────────────────
  const [row] = await tenantDb
    .select({
      id:              schema.products.id,
      name:            schema.products.name,
      slug:            schema.products.slug,
      description:     schema.products.description,
      sku:             schema.products.sku,
      brand:           schema.products.brand,
      gtin:            schema.products.gtin,
      condition:       schema.products.condition,
      price:           schema.products.price,
      publicPrice:     schema.products.publicPrice,
      memberPrice:     schema.products.memberPrice,
      memberPriceTenantOnly: schema.products.memberPriceTenantOnly,
      productType:     schema.products.productType,
      attributeGroups: schema.products.attributeGroups,
      images:          schema.products.images,
      stock:           schema.products.stock,
      categoryId:      schema.products.categoryId,
      sellerType:      schema.products.sellerType,
      mitraId:         schema.products.mitraId,
      categoryName:    schema.productCategories.name,
      categorySlug:    schema.productCategories.slug,
      // Gratis ongkir — badge di halaman ini, lihat docs/arsitektur-addon-ongkir.md.
      freeShippingMode:      schema.products.freeShippingMode,
      freeShippingProvinces: schema.products.freeShippingProvinces,
      freeShippingCities:    schema.products.freeShippingCities,
    })
    .from(schema.products)
    .leftJoin(schema.productCategories, eq(schema.productCategories.id, schema.products.categoryId))
    .leftJoin(schema.mitras, eq(schema.mitras.id, schema.products.mitraId))
    .where(and(
      eq(schema.products.slug, productSlug),
      eq(schema.products.status, "active"),
      producerActiveSql(schema), // produsen dinonaktifkan → halaman produk 404
    ))
    .limit(1);

  if (!row) notFound();

  // Pastikan mitra aktif (seller_type=mitra harus ada di mitras table)
  if (row.sellerType === "mitra" && !row.mitraId) notFound();

  // ── businessName cross-schema ─────────────────────────────────────────────
  let businessName: string | null = null;
  if (row.mitraId) {
    const [mitra] = await tenantDb
      .select({ businessId: schema.mitras.businessId })
      .from(schema.mitras)
      .where(eq(schema.mitras.id, row.mitraId))
      .limit(1);
    if (mitra) {
      const [biz] = await db
        .select({ name: memberBusinesses.name, brand: memberBusinesses.brand })
        .from(memberBusinesses)
        .where(eq(memberBusinesses.id, mitra.businessId))
        .limit(1);
      businessName = biz ? (biz.brand ?? biz.name) : null;
    }
  }

  // ── Variasi (jika variable product) ──────────────────────────────────────
  const isVariable = row.productType === "variable";
  let variations: ProductVariationData[] = [];

  if (isVariable) {
    const vrows = await tenantDb
      .select({
        id:             schema.productVariations.id,
        sku:            schema.productVariations.sku,
        price:          schema.productVariations.price,
        publicPrice:    schema.productVariations.publicPrice,
        memberPrice:    schema.productVariations.memberPrice,
        stock:          schema.productVariations.stock,
        images:         schema.productVariations.images,
        attributeCombo: schema.productVariations.attributeCombo,
        isActive:       schema.productVariations.isActive,
      })
      .from(schema.productVariations)
      .where(and(
        eq(schema.productVariations.productId, row.id),
        eq(schema.productVariations.isActive, true),
      ))
      .orderBy(schema.productVariations.createdAt);

    // v.price null (variasi tidak override harga sendiri) → fallback ke harga produk induk
    // (row.price) — resolve DI SINI, sebelum diteruskan ke client component, supaya seluruh
    // downstream (resolvePrice, priceMin/priceMax, add-to-cart) selalu terima angka valid,
    // tidak perlu tahu apakah nilainya explicit atau fallback.
    //
    // stock DI SINI adalah stok TERSEDIA (fisik dikurangi reservasi invoice pending lain),
    // BUKAN stok fisik mentah — lihat docs/arsitektur-stok.md. Halaman ini `revalidate = 60`,
    // jadi angka ini bisa basi sampai 60 detik; itu wajar untuk tampilan, validasi
    // sesungguhnya (checkout) selalu baca ulang dari DB.
    variations = await Promise.all(vrows.map(async v => {
      // Tiga field harga (dasar/publik/anggota) masing-masing ikut produk induk kalau kosong —
      // model harga baru, lihat docs/arsitektur-product.md § "Model Harga Baru".
      const merged = mergeVariationPrices(
        { price: row.price, publicPrice: row.publicPrice, memberPrice: row.memberPrice },
        { price: v.price,   publicPrice: v.publicPrice,   memberPrice: v.memberPrice },
      );
      return {
        id:             v.id,
        sku:            v.sku ?? row.sku,
        ...toPublicPriceFields(merged),
        stock:          await getAvailableStock(tenantDb, schema, v.id) ?? v.stock,
        images:         (Array.isArray(v.images) ? v.images : []) as ProductVariationData["images"],
        attributeCombo: (v.attributeCombo ?? {}) as Record<string, string>,
        isActive:       v.isActive,
      };
    }));
  }

  // priceMin/priceMax untuk variable product
  let priceMin = String(publicSellingPrice(row));
  let priceMax: string | null = null;
  if (isVariable && variations.length > 0) {
    // Harga JUAL per variasi untuk pembeli ini (bukan modal) — aturan sama dengan checkout.
    const prices = variations.map(v => resolveSellingPrice(v, sessionType, row.memberPriceTenantOnly));
    const minP   = Math.min(...prices);
    const maxP   = Math.max(...prices);
    priceMin = String(minP);
    priceMax = maxP !== minP ? String(maxP) : null;
  }

  // ── Images produk → ViewerImage[] ────────────────────────────────────────
  const rawImages = Array.isArray(row.images) ? row.images as Array<{
    id: string; url: string; variants?: Record<string, string> | null; alt: string; order: number;
  }> : [];

  const productImages: ViewerImage[] = rawImages.map(img => ({
    id:       img.id,
    url:      img.url,
    variants: img.variants,
    alt:      img.alt,
  }));

  // Stok tersedia — HANYA relevan untuk produk simple (variable pakai stock per-variasi di
  // atas). null kalau variable, supaya client tahu "tidak perlu ditampilkan di sini" berbeda
  // dari "stoknya 0". Lihat docs/arsitektur-stok.md.
  const availableStock = isVariable ? null : await getAvailableStock(tenantDb, schema, row.id);

  // ── ProductCardData untuk client component ────────────────────────────────
  const { coverUrl, coverVariants } = extractCover(row.images);
  const product: ProductCardData = {
    id:           row.id,
    name:         row.name,
    slug:         row.slug,
    description:  row.description,
    // Harga Dasar (modal) TIDAK ikut ke payload publik — props client component ter-serialize
    // ke HTML; lihat toPublicPriceFields().
    ...toPublicPriceFields(row),
    memberPriceTenantOnly: row.memberPriceTenantOnly,
    productType:  (row.productType ?? "simple") as "simple" | "variable",
    priceMin,
    priceMax,
    coverUrl,
    coverVariants,
    categoryName: row.categoryName ?? null,
    sellerType:   (row.sellerType ?? "tenant") as "tenant" | "mitra",
    businessName,
    mitraId:      row.mitraId ?? null,
    availableStock,
    // Gratis ongkir — TIDAK PERNAH untuk produk mitra, sama scope kota asal/lokasi pickup
    // per-produk (mitra sudah punya solusi sendiri di level entity). Guard eksplisit di sini
    // juga (bukan cuma percaya kolom DB "none" untuk mitra) — konsisten pola checkout/page.tsx.
    freeShippingMode:      row.mitraId ? "none" : row.freeShippingMode,
    freeShippingProvinces: row.mitraId ? [] : (row.freeShippingProvinces ?? []),
    freeShippingCities:    row.mitraId ? [] : (row.freeShippingCities ?? []),
  };

  // ── attribute groups ──────────────────────────────────────────────────────
  const attrGroups: AttributeGroup[] = (row.attributeGroups ?? []) as AttributeGroup[];

  // ── Produk terkait ────────────────────────────────────────────────────────
  let relatedProducts: ProductCardData[] = [];
  if (row.categoryId) {
    const relRows = await tenantDb
      .select({
        id:           schema.products.id,
        name:         schema.products.name,
        slug:         schema.products.slug,
        description:  schema.products.description,
        price:        schema.products.price,
        publicPrice:  schema.products.publicPrice,
        memberPrice:  schema.products.memberPrice,
      memberPriceTenantOnly: schema.products.memberPriceTenantOnly,
        productType:  schema.products.productType,
        images:       schema.products.images,
        categoryId:   schema.products.categoryId,
        sellerType:   schema.products.sellerType,
        mitraId:      schema.products.mitraId,
        categoryName: schema.productCategories.name,
      })
      .from(schema.products)
      .leftJoin(schema.productCategories, eq(schema.productCategories.id, schema.products.categoryId))
      .leftJoin(schema.mitras, eq(schema.mitras.id, schema.products.mitraId))
      .where(and(
        eq(schema.products.status, "active"),
        producerActiveSql(schema),
        eq(schema.products.categoryId, row.categoryId),
      ))
      .orderBy(desc(schema.products.createdAt))
      .limit(5);

    const relFiltered = relRows.filter(r => r.id !== row.id && (
      r.sellerType === "tenant" || (r.sellerType === "mitra" && r.mitraId != null)
    )).slice(0, 4);

    // priceMin/priceMax untuk variable related — COALESCE(variation.price, product.price) dulu
    const relVariableIds = relFiltered.filter(r => r.productType === "variable").map(r => r.id);
    const relPriceMap    = await resolveVariantPriceRanges(tenantClient, relVariableIds, sessionType);

    relatedProducts = relFiltered.map(r => {
      const { coverUrl: cv, coverVariants: cvs } = extractCover(r.images);
      const isVar  = r.productType === "variable";
      const range  = isVar ? relPriceMap.get(r.id) : null;
      return {
        id:           r.id,
        name:         r.name,
        slug:         r.slug,
        description:  r.description,
        ...toPublicPriceFields(r),
      memberPriceTenantOnly: r.memberPriceTenantOnly,
        productType:  (r.productType ?? "simple") as "simple" | "variable",
        priceMin:     range?.min ?? String(publicSellingPrice(r)),
        priceMax:     range && range.max !== range.min ? range.max : null,
        coverUrl:     cv,
        coverVariants: cvs,
        categoryName: r.categoryName ?? null,
        sellerType:   (r.sellerType ?? "tenant") as "tenant" | "mitra",
        businessName: null,
        mitraId:      r.mitraId ?? null,
      };
    });
  }

  // Desain kartu "Produk Lainnya" — lihat docs/arsitektur-product.md
  const tokoSettings     = await getSettings(tenantClient, "toko");
  const archiveDesignRaw = tokoSettings.product_archive_design as { design?: string } | undefined;
  const archiveDesign: ProductArchiveCardDesignId = PRODUCT_ARCHIVE_CARD_DESIGN_IDS.includes(archiveDesignRaw?.design as ProductArchiveCardDesignId)
    ? (archiveDesignRaw!.design as ProductArchiveCardDesignId)
    : "1";

  // Shell mobile — lihat lesson CLAUDE.md "Mobile Single-Page Shell" / post/[slug]/page.tsx
  // sebagai pola referensi.
  const [relativeBaseUrl, seoBase] = await Promise.all([
    resolveBaseUrl(slug),
    getTenantSeoBase(slug),
  ]);
  const navMenu = await getPublicNavMenu(tenantClient, slug, relativeBaseUrl);
  const pageUrl = `${seoBase.baseUrl}/produk/${productSlug}`;

  // Data terstruktur memakai harga PUBLIK — bukan harga anggota milik pengunjung yang sedang login
  const publicPrices = isVariable && variations.length > 0
    ? variations.map((v) => resolveSellingPrice(v, "public", row.memberPriceTenantOnly))
    : [publicSellingPrice(row)];

  return (
    <div className="py-10 px-4">
      <TrackEvent event="view_item" data={{ value: Math.min(...publicPrices), items: [{ item_id: row.id, item_name: row.name, price: Math.min(...publicPrices), quantity: 1 }] }} />
      <JsonLd data={[
        productLd({
          name: row.name, url: pageUrl, sku: row.sku, brand: row.brand, gtin: row.gtin, condition: row.condition,
          images: rawImages.map((img) => img.variants?.["square-large"] ?? img.url),
          description: tiptapToPlainText(row.description).slice(0, 5000),
          priceMin: Math.min(...publicPrices), priceMax: Math.max(...publicPrices),
          inStock: isVariable ? variations.some((v) => v.stock > 0) : (availableStock ?? row.stock) > 0,
          sellerName: businessName ?? seoBase.siteName,
        }),
        breadcrumbLd([
          { name: seoBase.siteName, url: seoBase.baseUrl },
          { name: "Produk", url: `${seoBase.baseUrl}/produk` },
          ...(row.categoryName && row.categorySlug ? [{ name: row.categoryName, url: `${seoBase.baseUrl}/produk/kategori/${row.categorySlug}` }] : []),
          { name: row.name, url: pageUrl },
        ]),
      ]} />
      <div className="max-w-7xl mx-auto space-y-12">

        {/* Breadcrumb — desktop saja, mobile sudah punya tombol back di overlay */}
        <nav className="hidden md:flex items-center gap-1.5 text-sm text-muted-foreground">
          <a href={`/${slug}/produk`} className="hover:text-foreground transition-colors">Produk</a>
          {row.categoryName && row.categorySlug && (
            <>
              <ChevronRight className="h-3.5 w-3.5" />
              <a href={`/${slug}/produk/kategori/${row.categorySlug}`} className="hover:text-foreground transition-colors">
                {row.categoryName}
              </a>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-foreground font-medium line-clamp-1">{row.name}</span>
        </nav>

        {/* Main: gallery + info */}
        <ProductDetailClient
          product={product}
          variations={variations}
          attrGroups={attrGroups}
          productImages={productImages}
          sessionType={sessionType}
          tenantSlug={slug}
          backHref={`${relativeBaseUrl}/produk`}
          navMenu={navMenu}
          siteName={tenant.name}
          pageUrl={pageUrl}
          forGabungRegistration={isForGabungRegistration}
        />

        {/* Deskripsi */}
        {row.description && (
          <section>
            <h2 className="text-lg font-semibold mb-4 pb-2 border-b border-border">Deskripsi Produk</h2>
            <div
              className="prose prose-sm max-w-none [&_p]:my-3 [&_ul]:my-3 [&_ol]:my-3 [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:mt-5 [&_h3]:mb-2"
              dangerouslySetInnerHTML={{ __html: demoteH1(renderBody(row.description, {
                imageBaseUrl: `${process.env.MINIO_PUBLIC_URL ?? "https://minio.jalakarta.com"}/tenant-${slug}`,
                tenantSlug: slug,
                baseUrl: relativeBaseUrl,
              })) }}
            />
          </section>
        )}

        {/* Produk terkait */}
        {relatedProducts.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold mb-4 pb-2 border-b border-border">Produk Lainnya</h2>
            <ProductArchiveCards design={archiveDesign} products={relatedProducts} tenantSlug={slug} sessionType={sessionType} />
          </section>
        )}

        {/* Spacer — elemen PALING TERAKHIR di halaman, cegah "Deskripsi Produk"/"Produk Lainnya"
            di atas ketutupan bar collapsed MobileActionSheet (yang render di dalam
            ProductDetailClient di atas, bukan di sini — spacer lokal MobileActionSheet sendiri
            tidak cukup karena kedua section ini render SETELAHNYA). Tinggi cocok dengan
            collapsed bar (h-24 di mobile-action-sheet.tsx). Lihat lesson CLAUDE.md. */}
        <div className="h-24 md:hidden" />

      </div>
    </div>
  );
}
