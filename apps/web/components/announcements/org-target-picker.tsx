"use client";

import { X } from "lucide-react";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { ORG_TYPES, type OrgTarget, type OrgType } from "@/lib/org-audience";

/** Pilihan organisasi penerima, dipakai formulir Pengumuman Pusat dan pengaturan platform. */
export function OrgTargetPicker({ value, onChange, types, orgs }: {
  value: OrgTarget; onChange: (v: OrgTarget) => void; types: OrgType[]; orgs: ComboboxOption[];
}) {
  return (
    <div className="space-y-2">
      <Combobox className="w-full" value={value.target} placeholder="Organisasi" searchPlaceholder="Cari..."
        onValueChange={(v) => onChange({ ...value, target: (v || "all") as OrgTarget["target"] })}
        options={[
          { value: "all", label: "Semua organisasi" },
          ...types.map((t) => ({ value: t, label: `Semua ${ORG_TYPES[t]}` })),
          ...(orgs.length ? [{ value: "tenants", label: "Organisasi pilihan" }] : []),
        ]} />
      {value.target === "tenants" && (
        <>
          <Combobox className="w-full" value="" placeholder="Tambah organisasi..." searchPlaceholder="Cari organisasi..."
            options={orgs.filter((o) => !value.tenantIds.includes(o.value))}
            onValueChange={(v) => v && onChange({ ...value, tenantIds: [...value.tenantIds, v] })} />
          <div className="flex flex-wrap gap-1.5">
            {value.tenantIds.map((id) => (
              <button key={id} type="button" onClick={() => onChange({ ...value, tenantIds: value.tenantIds.filter((x) => x !== id) })}
                className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs hover:bg-accent">
                {orgs.find((o) => o.value === id)?.label ?? id} <X className="h-3 w-3" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
