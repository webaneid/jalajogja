"use client";

import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";

/** Filter halaman Sinergi: memilih = pindah ke alamat pilihan itu (disusun di server). */
export function FilterSelect({ value, options, searchPlaceholder }: {
  value: string; options: { value: string; label: string; href: string }[]; searchPlaceholder?: string;
}) {
  const router = useRouter();
  return (
    <Combobox options={options} value={value} searchPlaceholder={searchPlaceholder}
      onValueChange={(v) => {
        const target = options.find((o) => o.value === v);
        if (target) router.push(target.href, { scroll: false });
      }} />
  );
}
