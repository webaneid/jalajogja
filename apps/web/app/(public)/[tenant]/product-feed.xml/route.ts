import { and, eq, sql } from "drizzle-orm";
import {
  createTenantDb, mergeVariationPrices, publicSellingPrice, producerActiveSql, getAvailableStock,
} from "@jalajogja/db";
import { isActiveTenant } from "@/lib/tenant-active";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { tiptapToPlainText } from "@/lib/seo";

// Umpan produk Google Merchant Center (RSS 2.0 + namespace g:) — docs/rencana-audit-seo.md § 9 tahap 3.
// HANYA data yang sudah publik di halaman produk; harga = harga PUBLIK (tidak pernah modal / harga anggota).
const FEED_CAP = 2000;

const x = (s: string) => s
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (name: string, value: string | null | undefined) => (value ? `<${name}>${x(value)}</${name}>` : "");

type Img = { url?: string; variants?: Record<string, string> | null };
const imageUrl = (images: unknown): string | null => {
  const first = Array.isArray(images) ? (images[0] as Img | undefined) : undefined;
  return first?.variants?.["square-large"] ?? first?.url ?? null;
};

export async function GET(_req: Request, { params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return new Response("Not Found", { status: 404 });

  const [base, { db, schema }] = [await getTenantSeoBase(slug), createTenantDb(slug)];
  const P = schema.products;
  const products = await db.select().from(P)
    .where(and(eq(P.status, "active"), producerActiveSql(schema), sql`coalesce(${P.robots}, 'index,follow') not like 'noindex%'`))
    .limit(FEED_CAP);

  const items: string[] = [];
  for (const p of products) {
    const link = `${base.baseUrl}/produk/${p.slug}`;
    const description = (tiptapToPlainText(p.description) || p.name).slice(0, 5000);
    const variations = p.productType === "variable"
      ? await db.select().from(schema.productVariations)
          .where(and(eq(schema.productVariations.productId, p.id), eq(schema.productVariations.isActive, true)))
      : [null];

    for (const v of variations) {
      const price = publicSellingPrice(v
        ? mergeVariationPrices({ price: p.price, publicPrice: p.publicPrice, memberPrice: null }, { price: v.price, publicPrice: v.publicPrice, memberPrice: null })
        : { price: p.price, publicPrice: p.publicPrice });
      const image = imageUrl(v?.images) ?? imageUrl(p.images);
      if (!(price > 0) || !image) continue; // Google menolak item tanpa harga / gambar
      const stock = (await getAvailableStock(db, schema, v?.id ?? p.id)) ?? v?.stock ?? p.stock;
      const options = v ? Object.values((v.attributeCombo ?? {}) as Record<string, string>).join(" / ") : "";
      const weight = v?.weightGram ?? p.weightGram;

      items.push(`<item>${[
        tag("g:id", v?.id ?? p.id),
        tag("g:item_group_id", v ? p.id : null),
        tag("g:title", (options ? `${p.name} - ${options}` : p.name).slice(0, 150)),
        tag("g:description", description),
        tag("g:link", link),
        tag("g:image_link", image),
        tag("g:price", `${Math.round(price)} IDR`),
        tag("g:availability", stock > 0 ? "in_stock" : "out_of_stock"),
        tag("g:condition", p.condition),
        tag("g:brand", p.brand),
        tag("g:gtin", p.gtin),
        // Tanpa barcode dan tanpa merek: nyatakan memang tidak punya pengenal, supaya tidak ditolak
        tag("g:identifier_exists", !p.gtin && !p.brand ? "no" : null),
        tag("g:shipping_weight", weight ? `${weight} g` : null),
      ].join("")}</item>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>`
    + tag("title", base.siteName) + tag("link", base.baseUrl) + tag("description", base.description || base.siteName)
    + items.join("") + `</channel></rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
