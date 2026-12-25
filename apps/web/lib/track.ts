// Peristiwa belanja ke pelacak yang DIPASANG TENANT (GA4 / GTM / Meta Pixel, /settings/seo).
// Tanpa ID terisi tidak ada skrip → fungsi ini diam. Tidak mengirim data pribadi (nama/HP/email).

export type TrackItem = { item_id: string; item_name: string; price: number; quantity: number };
export type CommerceEvent = "view_item" | "add_to_cart" | "begin_checkout" | "purchase";
export type CommerceData = { value: number; items: TrackItem[]; transaction_id?: string };

const PIXEL_NAME: Record<CommerceEvent, string> = {
  view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase",
};

type TrackingWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  fbq?: (...args: unknown[]) => void;
};

function send(event: CommerceEvent, data: CommerceData): boolean {
  const w = window as TrackingWindow;
  const payload = { currency: "IDR", ...data };
  if (w.gtag) w.gtag("event", event, payload);
  else if (w.dataLayer) w.dataLayer.push({ event, ecommerce: payload });   // hanya GTM
  const ids = data.items.map((i) => i.item_id);
  const beacon = document.querySelector<HTMLElement>("[data-pixel-beacon]")?.dataset.pixelBeacon;
  if (beacon) {
    // Halaman tagihan: kirim tanpa alamat halaman (tanpa referrer)
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.src = `https://www.facebook.com/tr?${new URLSearchParams({
      id: beacon, ev: PIXEL_NAME[event], "cd[currency]": "IDR", "cd[value]": String(data.value), "cd[content_ids]": JSON.stringify(ids),
    })}`;
  } else {
    w.fbq?.("track", PIXEL_NAME[event], { currency: "IDR", value: data.value, content_type: "product", content_ids: ids });
  }
  return !!(w.gtag || w.dataLayer || w.fbq || beacon);
}

/** Skrip pelacak dimuat setelah halaman interaktif — tunggu sebentar bila belum siap. */
export function trackCommerce(event: CommerceEvent, data: CommerceData, onSent?: () => void, attempt = 0): void {
  if (typeof window === "undefined") return;
  if (send(event, data)) { onSent?.(); return; }
  if (attempt < 10) window.setTimeout(() => trackCommerce(event, data, onSent, attempt + 1), 500);
}
