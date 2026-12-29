"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";

export type TermOption = { id: string; name: string; status: keyof typeof TERM_STATUS_LABEL };

export function TermPicker({ slug, path, terms, value }: { slug: string; path: "pengurus" | "divisi" | "pengurus/staf"; terms: TermOption[]; value: string }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="w-72">
        <Combobox
          options={terms.map((t) => ({ value: t.id, label: `${t.name} · ${TERM_STATUS_LABEL[t.status]}` }))}
          value={value}
          onValueChange={(id) => id && router.push(`/app/${slug}/${path}?term=${id}`)}
          placeholder="Pilih periode..."
        />
      </div>
      <Link href={`/app/${slug}/pengurus/periode`} className="text-sm text-primary hover:underline">Kelola periode</Link>
    </div>
  );
}
