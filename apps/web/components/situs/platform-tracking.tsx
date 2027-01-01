"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { TrackingScripts } from "@/components/website/public/tracking-scripts";
import type { TrackingConfig } from "@/lib/tracking-ids";

// Hanya halaman publik ini yang diukur. Halaman bertoken, akun, dashboard, dan website tenant tidak pernah.
const TRACKED = /^\/$|^\/(tentang|daftar|masuk|syarat|privasi)$|^\/dokumentasi(\/|$)/;

export function PlatformTracking({ config }: { config: TrackingConfig }) {
  const tracked = TRACKED.test(usePathname() ?? "");
  const { ga4 } = config;

  // Skrip yang sudah termuat tetap hidup saat pindah halaman tanpa muat ulang: GA4 dimatikan di luar daftar
  useEffect(() => {
    if (!ga4) return;
    const flags = window as unknown as Record<string, boolean>;
    flags[`ga-disable-${ga4}`] = !tracked;
    return () => { flags[`ga-disable-${ga4}`] = true; };
  }, [tracked, ga4]);

  return tracked ? <TrackingScripts config={{ ...config, pixel: "" }} /> : null;
}

/** Untuk halaman statis (dokumentasi): ID diambil peramban, supaya halamannya tidak bergantung pada database. */
export function PlatformTrackingFetched() {
  const [config, setConfig] = useState<TrackingConfig | null>(null);
  useEffect(() => {
    fetch("/api/situs/pelacakan")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { gtm: string; ga4: string } | null) => d && setConfig({ ...d, pixel: "", google: "", bing: "" }))
      .catch(() => {});
  }, []);
  return config ? <PlatformTracking config={config} /> : null;
}
