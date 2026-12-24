"use client";

// Peta kecil di halaman detail publik. Hanya dirender bila pemiliknya menyalakan "tampilkan peta".
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import type { Pin } from "@/lib/map-pin";

export function PinMap({ pin, apiKey, mapId }: { pin: Pin; apiKey: string; mapId: string }) {
  return (
    <div className="space-y-2">
      <h2 className="text-base font-semibold">Lokasi</h2>
      <div className="h-64 overflow-hidden rounded-lg border border-border">
        <APIProvider apiKey={apiKey} language="id" region="ID">
          <Map mapId={mapId} defaultCenter={pin} defaultZoom={15} gestureHandling="cooperative"
            streetViewControl={false} mapTypeControl={false}>
            <AdvancedMarker position={pin} />
          </Map>
        </APIProvider>
      </div>
      <a className="btn btn-outline-dark btn-sm" target="_blank" rel="noopener noreferrer"
        href={`https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`}>
        Petunjuk arah
      </a>
    </div>
  );
}
