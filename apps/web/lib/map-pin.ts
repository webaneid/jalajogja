export type Pin = { lat: number; lng: number };

/** Satu-satunya pintu koordinat ke halaman publik: saklar mati = tidak dikirim sama sekali. */
export function publicPin(showMap: boolean | null | undefined, lat: number | null | undefined, lng: number | null | undefined): Pin | null {
  return showMap && lat != null && lng != null ? { lat, lng } : null;
}
