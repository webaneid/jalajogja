"use client";

import { usePathname, useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";

export function RecapYearFilter({ years, year }: { years: number[]; year: number }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Combobox options={years.map((y) => ({ value: String(y), label: `Tahun ${y}` }))} value={String(year)}
      onValueChange={(v) => v && router.push(`${pathname}?tahun=${v}`)} searchPlaceholder="Cari tahun…" className="w-40" />
  );
}
