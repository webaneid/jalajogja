// Pembentuk data terstruktur schema.org (JSON-LD) — docs/rencana-audit-seo.md § 9 tahap 2.
// Murni (tanpa query). Aturan: hanya data yang SUDAH tampil publik di halaman itu, dan hanya milik tenant.

export type Ld = Record<string, unknown>;

/** Buang properti kosong supaya JSON-LD tidak berisi null/""/[] */
function clean<T extends Ld>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) =>
    v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))) as T;
}

const isoDate = (d: Date | string | null | undefined): string | undefined => {
  if (!d) return undefined;
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

export type OrgInfo = {
  name: string;
  url: string;
  description?: string | null;
  logoUrl?: string | null;
  sameAs?: string[];
  email?: string | null;
  telephone?: string | null;
  address?: { street?: string | null; locality?: string | null; region?: string | null; postalCode?: string | null };
};

function postalAddress(a: OrgInfo["address"]): Ld | undefined {
  if (!a || !(a.street || a.locality || a.region)) return undefined;
  return clean({
    "@type": "PostalAddress",
    streetAddress: a.street, addressLocality: a.locality, addressRegion: a.region,
    postalCode: a.postalCode, addressCountry: "ID",
  });
}

export function organizationLd(org: OrgInfo): Ld {
  return clean({
    "@context": "https://schema.org", "@type": "Organization", "@id": `${org.url}#organization`,
    name: org.name, url: org.url, description: org.description,
    logo: org.logoUrl, sameAs: org.sameAs, email: org.email, telephone: org.telephone,
    address: postalAddress(org.address),
  });
}

export function websiteLd(org: Pick<OrgInfo, "name" | "url">): Ld {
  return {
    "@context": "https://schema.org", "@type": "WebSite", "@id": `${org.url}#website`,
    name: org.name, url: org.url, inLanguage: "id-ID",
    publisher: { "@id": `${org.url}#organization` },
  };
}

export function collectionLd(p: { name: string; url: string; description?: string; siteUrl: string }): Ld {
  return clean({
    "@context": "https://schema.org", "@type": "CollectionPage",
    name: p.name, url: p.url, description: p.description, inLanguage: "id-ID",
    isPartOf: { "@id": `${p.siteUrl}#website` },
  });
}

export function donationLd(p: {
  name: string; url: string; description?: string; imageUrl?: string | null; organizer: { name: string; url: string };
}): Ld {
  const recipient = { "@type": "Organization", "@id": `${p.organizer.url}#organization`, name: p.organizer.name };
  return clean({
    "@context": "https://schema.org", "@type": "WebPage",
    name: p.name, url: p.url, description: p.description, image: p.imageUrl, inLanguage: "id-ID",
    publisher: recipient,
    potentialAction: { "@type": "DonateAction", recipient, target: p.url },
  });
}

export function breadcrumbLd(items: { name: string; url: string }[]): Ld {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

export function articleLd(p: {
  headline: string; url: string; description?: string | null; imageUrl?: string | null;
  publishedAt?: Date | string | null; updatedAt?: Date | string | null;
  authorName?: string | null; publisher: Pick<OrgInfo, "name" | "url" | "logoUrl">;
}): Ld {
  return clean({
    "@context": "https://schema.org", "@type": "Article",
    headline: p.headline.slice(0, 110), url: p.url, mainEntityOfPage: p.url,
    description: p.description, image: p.imageUrl,
    datePublished: isoDate(p.publishedAt), dateModified: isoDate(p.updatedAt),
    author: p.authorName ? { "@type": "Person", name: p.authorName } : { "@id": `${p.publisher.url}#organization` },
    publisher: clean({ "@type": "Organization", "@id": `${p.publisher.url}#organization`, name: p.publisher.name, url: p.publisher.url, logo: p.publisher.logoUrl }),
  });
}

export function productLd(p: {
  name: string; url: string; images: string[]; description?: string | null;
  sku?: string | null; brand?: string | null; gtin?: string | null; condition?: string | null;
  priceMin: number; priceMax: number; inStock: boolean; sellerName: string;
}): Ld | null {
  if (!(p.priceMin > 0)) return null; // Google menolak harga 0
  const availability = `https://schema.org/${p.inStock ? "InStock" : "OutOfStock"}`;
  const itemCondition = `https://schema.org/${p.condition === "used" ? "UsedCondition" : p.condition === "refurbished" ? "RefurbishedCondition" : "NewCondition"}`;
  const seller = { "@type": "Organization", name: p.sellerName };
  const offers = p.priceMax > p.priceMin
    ? { "@type": "AggregateOffer", lowPrice: p.priceMin, highPrice: p.priceMax, priceCurrency: "IDR", availability, url: p.url, seller }
    : { "@type": "Offer", price: p.priceMin, priceCurrency: "IDR", availability, itemCondition, url: p.url, seller };
  return clean({
    "@context": "https://schema.org", "@type": "Product",
    name: p.name, url: p.url, image: p.images, description: p.description,
    sku: p.sku, gtin: p.gtin, brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers,
  });
}

/** null bila tanpa tanggal mulai atau tempat — keduanya wajib bagi Google. */
export function eventLd(p: {
  name: string; url: string; description?: string | null; imageUrl?: string | null;
  startsAt: Date | string | null; endsAt?: Date | string | null;
  location?: string | null; locationDetail?: string | null;
  organizer: Pick<OrgInfo, "name" | "url">;
  prices: number[];
}): Ld | null {
  const start = isoDate(p.startsAt);
  const place = p.location?.trim();
  if (!start || !place) return null;
  const online = /^https?:\/\//i.test(place);
  return clean({
    "@context": "https://schema.org", "@type": "Event",
    name: p.name, url: p.url, description: p.description, image: p.imageUrl,
    startDate: start, endDate: isoDate(p.endsAt),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: `https://schema.org/${online ? "OnlineEventAttendanceMode" : "OfflineEventAttendanceMode"}`,
    location: online
      ? { "@type": "VirtualLocation", url: p.url }
      : clean({ "@type": "Place", name: place, address: p.locationDetail || place }),
    organizer: { "@type": "Organization", name: p.organizer.name, url: p.organizer.url },
    offers: p.prices.length
      ? { "@type": "AggregateOffer", lowPrice: Math.min(...p.prices), highPrice: Math.max(...p.prices), priceCurrency: "IDR", url: p.url }
      : undefined,
  });
}

export function localBusinessLd(p: {
  name: string; url: string; description?: string | null; imageUrl?: string | null; logoUrl?: string | null;
  locality?: string | null; region?: string | null; telephone?: string | null; email?: string | null;
  sameAs?: string[]; type?: "LocalBusiness" | "EducationalOrganization";
}): Ld {
  return clean({
    "@context": "https://schema.org", "@type": p.type ?? "LocalBusiness",
    name: p.name, url: p.url, description: p.description,
    image: p.imageUrl ?? p.logoUrl, logo: p.logoUrl,
    address: postalAddress({ locality: p.locality, region: p.region }),
    telephone: p.telephone, email: p.email, sameAs: p.sameAs,
  });
}

export function personLd(p: {
  name: string; url: string; jobTitle?: string | null; description?: string | null; imageUrl?: string | null;
  organization?: string | null; locality?: string | null; region?: string | null;
  telephone?: string | null; email?: string | null; sameAs?: string[];
}): Ld {
  return clean({
    "@context": "https://schema.org", "@type": "Person",
    name: p.name, url: p.url, jobTitle: p.jobTitle, description: p.description, image: p.imageUrl,
    worksFor: p.organization ? { "@type": "Organization", name: p.organization } : undefined,
    address: postalAddress({ locality: p.locality, region: p.region }),
    telephone: p.telephone, email: p.email, sameAs: p.sameAs,
  });
}

/** Aman disisipkan ke dalam <script>: "<" di-escape sehingga teks isian tidak bisa menutup tag. */
export function serializeLd(data: Ld): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
