"use client";

import { usePathname, useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";

export function TermSelect({ terms, value }: { terms: { path: string; label: string }[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname(); // jalan juga di custom domain (tanpa slug)
  return (
    <Combobox
      options={terms.map((t) => ({ value: t.path, label: t.label }))}
      value={value}
      onValueChange={(path) => path && router.push(pathname.replace(/(\/susunan-pengurus).*$/, `$1/${path}`))}
      placeholder="Pilih periode..."
    />
  );
}
