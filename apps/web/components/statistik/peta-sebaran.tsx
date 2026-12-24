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
      // Atas lebih lega: pin berdiri di atas titiknya
      { top: 68, bottom: 16, left: 40, right: 40 },
    );
  }, [map, points]);
  return null;
}

const PIN_RATIO = 42 / 32; // tinggi : lebar, sesuai viewBox
// Sedikit membesar sesuai jumlah; angka ribuan tetap muat
const pinWidth = (count: number, max: number) => Math.round(32 + 16 * Math.sqrt(count / max));

function Pin({ count, width }: { count: number; width: number }) {
  const text = count.toLocaleString("id-ID");
  return (
    <svg
      width={width}
      height={width * PIN_RATIO}
      viewBox="0 0 32 42"
      className="cursor-pointer text-primary drop-shadow-md transition-transform hover:-translate-y-1"
    >
      <path
        d="M16 1C7.7 1 1 7.7 1 16c0 10.6 12.6 22.3 14.1 23.7a1.3 1.3 0 0 0 1.8 0C18.4 38.3 31 26.6 31 16 31 7.7 24.3 1 16 1Z"
        fill="currentColor"
        stroke="#fff"
        strokeWidth="1.5"
      />
      <circle cx="16" cy="16" r="11" fill="#fff" />
      <text
        x="16"
        y="16"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        fontWeight="700"
        fontSize={text.length > 3 ? 8 : text.length > 2 ? 9.5 : 12}
      >
        {text}
      </text>
    </svg>
  );
}

function Pins({ points, label }: { points: PetaPoint[]; label: string }) {
  const [selected, setSelected] = useState<PetaPoint | null>(null);
  const max = Math.max(...points.map((p) => p.count), 1);

  return (
    <>
      {points.map((p, i) => (
        // Ujung pin = titik kabupaten (anchor bawaan AdvancedMarker: tengah-bawah).
        // Pin kecil ditaruh di atas yang besar supaya tidak tertutup.
        <AdvancedMarker key={p.id} position={p} zIndex={i} title={`${p.name}: ${p.count}`} onClick={() => setSelected(p)}>
          <Pin count={p.count} width={pinWidth(p.count, max)} />
        </AdvancedMarker>
      ))}
      {selected && (
        <InfoWindow
          position={selected}
          pixelOffset={[0, -pinWidth(selected.count, max) * PIN_RATIO]}
          onCloseClick={() => setSelected(null)}
        >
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
              <Pins key={layer.key} points={layer.points} label={layer.label} />
            </Map>
          </APIProvider>
        ) : null}
      </div>

      <p className="text-xs text-muted-foreground">
        Jumlah per kabupaten/kota; pin menandai daerah, bukan alamat siapa pun.
        {layer.unmapped > 0 && ` ${layer.unmapped.toLocaleString("id-ID")} data belum masuk peta (wilayah belum diisi atau di luar negeri).`}
      </p>
    </section>
  );
}
