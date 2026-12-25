"use client";

// SATU formulir keikutsertaan — dipakai pengurus dan anggota (docs/rencana-program-sinergi.md § 3).
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";

export type BusinessOption = { id: string; name: string; missing: string[] };
export type ListingValues = { businessId: string; categoryId: string; offer: string; consent: boolean };

type Props = {
  categories: { id: string; name: string }[];
  businesses: BusinessOption[];
  initial?: ListingValues;
  lockBusiness?: boolean;
  askConsent: boolean;       // hanya pemilik usaha yang bisa menyetujui nomornya
  completeHref?: string;     // tautan melengkapi data usaha
  submitLabel: string;
  onSubmit: (values: ListingValues) => Promise<{ ok: boolean; error?: string }>;
  onCancel?: () => void;
};

export function ListingForm({ categories, businesses, initial, lockBusiness, askConsent, completeHref, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<ListingValues>(initial ?? {
    businessId: businesses.length === 1 ? businesses[0]!.id : "", categoryId: "", offer: "", consent: false,
  });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const set = (patch: Partial<ListingValues>) => setValues((v) => ({ ...v, ...patch }));
  const chosen = businesses.find((b) => b.id === values.businessId);

  return (
    <form
      className="space-y-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const res = await onSubmit(values);
          if (!res.ok) setError(res.error ?? "Gagal menyimpan.");
        });
      }}
    >
      <div className="space-y-1">
        <span className="font-medium">Usaha *</span>
        <Combobox options={businesses.map((b) => ({ value: b.id, label: b.name }))} value={values.businessId}
          onValueChange={(businessId) => set({ businessId })} placeholder="Pilih usaha" disabled={lockBusiness} />
        {chosen && chosen.missing.length > 0 && (
          <p className="text-xs text-red-600">
            Data usaha belum lengkap: {chosen.missing.join(", ")}.{" "}
            {completeHref && <a href={completeHref} className="underline">Lengkapi sekarang</a>}
          </p>
        )}
      </div>
      <div className="space-y-1">
        <span className="font-medium">Kategori kebutuhan *</span>
        <Combobox options={categories.map((c) => ({ value: c.id, label: c.name }))} value={values.categoryId}
          onValueChange={(categoryId) => set({ categoryId })} placeholder="Pilih kategori" />
      </div>
      <label className="block space-y-1">
        <span className="font-medium">Penawaran singkat *</span>
        <Textarea value={values.offer} maxLength={300} rows={3} onChange={(e) => set({ offer: e.target.value })}
          placeholder="Apa yang bisa Anda bantu untuk kebutuhan ini?" />
        <span className="block text-xs text-muted-foreground">Nama, foto, lokasi, dan kontak diambil dari data usaha.</span>
      </label>
      {askConsent && (
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={values.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>Nomor WhatsApp usaha saya boleh dihubungi pengunjung lewat halaman program ini.</span>
        </label>
      )}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>{pending ? "Menyimpan..." : submitLabel}</Button>
        {onCancel && <Button type="button" size="sm" variant="outline" onClick={onCancel}>Batal</Button>}
      </div>
    </form>
  );
}
