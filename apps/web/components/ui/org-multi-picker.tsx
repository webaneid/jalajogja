"use client";

// Pilih "semua tenant" atau beberapa organisasi.
import { Combobox } from "@/components/ui/combobox";

export type OrgPick = { all: boolean; ids: string[] };
export const EMPTY_PICK: OrgPick = { all: false, ids: [] };

export function OrgMultiPicker({ value, onChange, options }: {
  value: OrgPick; onChange: (v: OrgPick) => void; options: { value: string; label: string }[];
}) {
  const label = (id: string) => options.find((o) => o.value === id)?.label ?? id;
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={value.all} onChange={(e) => onChange({ ...value, all: e.target.checked })} className="rounded border-input" />
        Semua tenant
      </label>
      {!value.all && (
        <>
          <Combobox options={options.filter((o) => !value.ids.includes(o.value))} value=""
            onValueChange={(v) => v && onChange({ ...value, ids: [...value.ids, v] })}
            placeholder="Pilih tenant…" searchPlaceholder="Cari tenant…" className="w-full" />
          {value.ids.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {value.ids.map((id) => (
                <button key={id} type="button" onClick={() => onChange({ ...value, ids: value.ids.filter((x) => x !== id) })}
                  className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">{label(id)} ✕</button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
