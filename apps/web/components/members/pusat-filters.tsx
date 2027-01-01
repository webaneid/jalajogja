"use client";

import { useRouter } from "next/navigation";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";

/** Filter khusus IKPM Pusat: organisasi dan PC IKPM. Memilih = pindah halaman (filter lain direset). */
export function PusatFilters({ path, orgs, cabangs, org, pc }: {
  path: string; orgs: ComboboxOption[]; cabangs: ComboboxOption[]; org: string; pc: string;
}) {
  const router = useRouter();
  const go = (next: { org: string; pc: string }) => {
    const p = new URLSearchParams();
    if (next.org) p.set("org", next.org);
    if (next.pc) p.set("pc", next.pc);
    router.push(p.size ? `${path}?${p}` : path);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Combobox className="w-full sm:w-72" options={orgs} value={org} clearable
        placeholder="Semua organisasi" searchPlaceholder="Cari cabang, forum, marhalah..." onValueChange={(v) => go({ org: v, pc })} />
      <Combobox className="w-full sm:w-72" options={cabangs} value={pc} clearable
        placeholder="Semua PC IKPM" searchPlaceholder="Cari PC IKPM..." onValueChange={(v) => go({ org, pc: v })} />
    </div>
  );
}
