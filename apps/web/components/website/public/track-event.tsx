"use client";

import { useEffect } from "react";
import { trackCommerce, type CommerceData, type CommerceEvent } from "@/lib/track";

/** Kirim satu peristiwa saat halaman dibuka. `onceKey` = hanya sekali per perangkat (mis. pembelian). */
export function TrackEvent({ event, data, onceKey }: { event: CommerceEvent; data: CommerceData; onceKey?: string }) {
  useEffect(() => {
    const key = onceKey ? `trk:${onceKey}` : null;
    try { if (key && window.localStorage.getItem(key)) return; } catch { /* penyimpanan diblokir */ }
    trackCommerce(event, data, () => {
      try { if (key) window.localStorage.setItem(key, "1"); } catch { /* idem */ }
    });
    // Sekali per halaman; data berasal dari server dan tidak berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, onceKey]);
  return null;
}
