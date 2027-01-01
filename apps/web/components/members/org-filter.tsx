"use client";

import { useRouter } from "next/navigation";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";

/** Filter organisasi khusus IKPM Pusat; memilih = pindah ke halaman dengan ?org= (filter lain direset). */
export function OrgFilter({ path, options, value }: { path: string; options: ComboboxOption[]; value: string }) {
  const router = useRouter();
  return (
    <Combobox
      className="w-full sm:w-72" options={options} value={value} clearable
      placeholder="Semua organisasi" searchPlaceholder="Cari cabang, forum, marhalah..."
      onValueChange={(v) => router.push(v ? `${path}?org=${encodeURIComponent(v)}` : path)}
    />
  );
}
