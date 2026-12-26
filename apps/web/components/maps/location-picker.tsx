"use client";

/// <reference types="google.maps" />
// Isian pin lokasi seperti ACF Google Map: cari tempat → pin terpasang, bisa digeser/diketuk.
// Dipakai form usaha & pesantren (anggota dan admin). docs/rencana-peta.md § 7.
import * as React from "react";
import { APIProvider, Map, AdvancedMarker, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { LoaderIcon, LocateFixedIcon, Trash2Icon } from "lucide-react";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";

export type LocationValue = { latitude: number | null; longitude: number | null; showMap: boolean };

type Config = { apiKey: string | null; mapId: string; center: { lat: number; lng: number } | null };
const INDONESIA = { lat: -2.5, lng: 118 };

const ShowMapLockContext = React.createContext(false);

/** Dipasang halaman admin: saklar tampil peta milik anggota berakun tidak bisa diubah (server juga menolak). */
export function ShowMapLock({ locked, children }: { locked: boolean; children: React.ReactNode }) {
  return <ShowMapLockContext.Provider value={locked}>{children}</ShowMapLockContext.Provider>;
}

/** true = admin mengisi untuk anggota berakun: pilihan "tampil publik" hanya milik anggota. */
export const useShowMapLocked = () => React.useContext(ShowMapLockContext);

export function LocationPicker({ value, onChange, regencyId, disabled, lockShowMap }: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  regencyId?: number | null;
  disabled?: boolean;
  /** Admin mengisi untuk anggota berakun: saklar tampil hanya boleh diubah pemiliknya. */
  lockShowMap?: boolean;
}) {
  const locked = React.useContext(ShowMapLockContext) || lockShowMap;
  const [config, setConfig] = React.useState<Config | null>(null);
  React.useEffect(() => {
    let batal = false;
    fetch(`/api/ref/maps-config${regencyId ? `?regencyId=${regencyId}` : ""}`)
      .then((r) => r.json()).then((c: Config) => { if (!batal) setConfig(c); })
      .catch(() => {});
    return () => { batal = true; };
  }, [regencyId]);

  if (!config?.apiKey) return null; // tanpa key: bagian ini tidak tampil, pin lama tidak tersentuh

  return (
    <APIProvider apiKey={config.apiKey} language="id" region="ID">
      <PickerBody value={value} onChange={onChange} config={config} disabled={disabled} lockShowMap={locked} />
    </APIProvider>
  );
}

function PickerBody({ value, onChange, config, disabled, lockShowMap }: {
  value: LocationValue; onChange: (next: LocationValue) => void; config: Config;
  disabled?: boolean; lockShowMap?: boolean;
}) {
  const mapInstanceId = React.useId();
  const map = useMap(mapInstanceId);
  const pin = value.latitude != null && value.longitude != null
    ? { lat: value.latitude, lng: value.longitude } : null;
  const [pesan, setPesan] = React.useState("");

  const pasang = (lat: number, lng: number) => {
    if (!disabled) onChange({ ...value, latitude: lat, longitude: lng });
  };
  const lompat = (lat: number, lng: number) => {
    pasang(lat, lng);
    map?.panTo({ lat, lng });
    map?.setZoom(17);
  };

  // Alamat kabupaten berganti dan belum ada pin → pindahkan tampilan ke sana
  React.useEffect(() => {
    if (map && !pin && config.center) { map.panTo(config.center); map.setZoom(12); }
  }, [map, config.center?.lat, config.center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  function lokasiSaya() {
    setPesan("");
    if (!navigator.geolocation) return setPesan("Perangkat ini tidak mendukung lokasi.");
    navigator.geolocation.getCurrentPosition(
      (p) => lompat(p.coords.latitude, p.coords.longitude),
      () => setPesan("Lokasi tidak bisa diambil. Izinkan akses lokasi, atau cari / ketuk di peta."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-foreground">
        Lokasi di peta <span className="font-normal text-muted-foreground">(opsional)</span>
      </span>

      <PlaceSearch center={pin ?? config.center} disabled={disabled} onPick={lompat} />

      <div className="h-64 overflow-hidden rounded-md border border-border">
        <Map
          id={mapInstanceId}
          mapId={config.mapId}
          defaultCenter={pin ?? config.center ?? INDONESIA}
          defaultZoom={pin ? 17 : config.center ? 12 : 4}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          onClick={(e) => { const p = e.detail.latLng; if (p) pasang(p.lat, p.lng); }}
        >
          {pin && (
            <AdvancedMarker
              position={pin}
              draggable={!disabled}
              onDragEnd={(e) => { if (e.latLng) pasang(e.latLng.lat(), e.latLng.lng()); }}
            />
          )}
        </Map>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={lokasiSaya}>
          <LocateFixedIcon className="size-4" /> Pakai lokasi saya
        </Button>
        {pin && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled}
            onClick={() => onChange({ latitude: null, longitude: null, showMap: false })}>
            <Trash2Icon className="size-4" /> Hapus pin
          </Button>
        )}
        <span className="text-xs text-muted-foreground">Cari nama tempat, atau ketuk/geser pin di peta.</span>
      </div>
      {pesan && <p className="text-xs text-destructive">{pesan}</p>}

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={value.showMap}
          disabled={disabled || lockShowMap || !pin}
          onChange={(e) => onChange({ ...value, showMap: e.target.checked })} />
        <span>
          Tampilkan peta di profil publik
          <span className="block text-xs text-muted-foreground">
            {lockShowMap
              ? "Hanya anggota pemilik data yang bisa mengubah pilihan ini. Memindahkan pin akan menyembunyikan peta sampai pemiliknya menyalakan lagi."
              : "Bila aktif, siapa pun bisa melihat titik lokasi ini. Pertimbangkan bila lokasinya rumah."}
          </span>
        </span>
      </label>
    </div>
  );
}

function PlaceSearch({ center, disabled, onPick }: {
  center: { lat: number; lng: number } | null; disabled?: boolean; onPick: (lat: number, lng: number) => void;
}) {
  const places = useMapsLibrary("places");
  const [query, setQuery] = React.useState("");
  const [items, setItems] = React.useState<google.maps.places.PlacePrediction[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const token = React.useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  React.useEffect(() => {
    if (!places || query.trim().length < 3) { setItems([]); return; }
    let batal = false;
    const timer = setTimeout(async () => {
      setBusy(true); setError("");
      try {
        token.current ??= new places.AutocompleteSessionToken();
        const res = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query, sessionToken: token.current, language: "id",
          ...(center ? { locationBias: { center, radius: 50_000 } } : {}),
        });
        if (!batal) setItems(res.suggestions.flatMap((s) => (s.placePrediction ? [s.placePrediction] : [])));
      } catch (err) {
        console.error("[LocationPicker] pencarian tempat gagal", err);
        if (!batal) { setItems([]); setError("Pencarian tidak tersedia. Ketuk titiknya di peta."); }
      } finally {
        if (!batal) setBusy(false);
      }
    }, 400);
    return () => { batal = true; clearTimeout(timer); };
  }, [places, query]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pilih(p: google.maps.places.PlacePrediction) {
    try {
      const place = p.toPlace();
      await place.fetchFields({ fields: ["location"] });
      if (place.location) onPick(place.location.lat(), place.location.lng());
      setQuery(""); setItems([]);
    } catch (err) {
      console.error("[LocationPicker] detail tempat gagal", err);
      setError("Tempat itu tidak bisa dibuka. Ketuk titiknya di peta.");
    } finally {
      token.current = null; // satu sesi penagihan selesai
    }
  }

  return (
    <div>
      <Command shouldFilter={false} className="h-auto rounded-md border border-border">
        <CommandInput value={query} onValueChange={setQuery} disabled={disabled}
          placeholder="Cari nama tempat atau alamat…"
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
        {(items.length > 0 || busy) && (
          <CommandList className="max-h-56">
            {busy && <div className="flex justify-center p-2"><LoaderIcon className="size-4 animate-spin" /></div>}
            <CommandGroup>
              {items.map((p) => (
                <CommandItem key={p.placeId} value={p.placeId} onSelect={() => pilih(p)}>
                  {p.text.text}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        )}
      </Command>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
