"use client";

import { useEffect, useRef, useState } from "react";
import { APIProvider, Map, AdvancedMarker, InfoWindow, useMap } from "@vis.gl/react-google-maps";
import { MapPin } from "lucide-react";
import type { PetaLayer, PetaPoint } from "@/lib/peta-sebaran";

// Peta sebaran (docs/rencana-peta.md § 2). Script Google baru dimuat saat bagian ini terlihat di layar
// (hemat kuota). Kalau peta gagal, statistik di bawahnya tetap tampil.

const INDONESIA = { lat: -2.5, lng: 118 };

function FitPoints({ points }: { points: PetaPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (!map || points.length === 0) return;
    if (points.length === 1) {
      map.setCenter(points[0]!);
      map.setZoom(9);
      return;
    }
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    map.fitBounds(
      { north: Math.max(...lats), south: Math.min(...lats), east: Math.max(...lngs), west: Math.min(...lngs) },
      48,
    );
  }, [map, points]);
  return null;
}

function Bubbles({ points, label }: { points: PetaPoint[]; label: string }) {
  const [selected, setSelected] = useState<PetaPoint | null>(null);
  const max = Math.max(...points.map((p) => p.count), 1);

  return (
    <>
      {points.map((p, i) => {
        const size = Math.round(28 + 28 * Math.sqrt(p.count / max));
        return (
          // Bulatan kecil ditaruh di atas yang besar supaya tidak tertutup
          <AdvancedMarker key={p.id} position={p} zIndex={i} title={`${p.name}: ${p.count}`} onClick={() => setSelected(p)}>
            <div
              className="flex translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-primary text-xs font-bold text-primary-foreground shadow-md"
              style={{ width: size, height: size }}
            >
              {p.count.toLocaleString("id-ID")}
            </div>
          </AdvancedMarker>
        );
      })}
      {selected && (
        <InfoWindow position={selected} onCloseClick={() => setSelected(null)}>
          <p className="text-sm font-semibold text-black">{selected.name}</p>
          <p className="text-xs text-black">{selected.count.toLocaleString("id-ID")} {label.toLowerCase()}</p>
        </InfoWindow>
      )}
    </>
  );
}

export function PetaSebaran({ layers, apiKey, mapId }: { layers: PetaLayer[]; apiKey: string; mapId: string }) {
  const [activeKey, setActiveKey] = useState(layers[0]!.key);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const layer = layers.find((l) => l.key === activeKey) ?? layers[0]!;

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // Dipanggil Google kalau key ditolak (domain belum diizinkan, billing mati, dst)
    const w = window as typeof window & { gm_authFailure?: () => void };
    w.gm_authFailure = () => setFailed(true);
    return () => { delete w.gm_authFailure; };
  }, []);

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2 text-base font-bold">
        <MapPin className="h-5 w-5 text-primary" />
        Peta Sebaran
      </div>

      <div className="flex flex-wrap gap-2">
        {layers.map((l) => (
          <button
            key={l.key}
            type="button"
            onClick={() => setActiveKey(l.key)}
            aria-pressed={l.key === layer.key}
            className={`btn btn-sm ${l.key === layer.key ? "btn-primary" : "btn-outline-dark"}`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div ref={boxRef} className="h-[360px] overflow-hidden rounded-xl border border-border bg-muted md:h-[460px]">
        {failed ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
            Peta sedang tidak bisa dimuat.
          </p>
        ) : visible ? (
          <APIProvider apiKey={apiKey} language="id" region="ID" onError={() => setFailed(true)}>
            <Map
              mapId={mapId}
              defaultCenter={INDONESIA}
              defaultZoom={4}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
            >
              <FitPoints points={layer.points} />
              <Bubbles key={layer.key} points={layer.points} label={layer.label} />
            </Map>
          </APIProvider>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Jumlah per kabupaten/kota; titik bukan alamat siapa pun.
        {layer.unmapped > 0 && ` ${layer.unmapped.toLocaleString("id-ID")} data belum masuk peta (wilayah belum diisi atau di luar negeri).`}
      </p>
    </section>
  );
}
