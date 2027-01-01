import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { alamatPanduan } from "@/content/dokumentasi/daftar-isi";
import type { Panduan } from "@/content/dokumentasi/tipe";

export function DaftarPanduan({ panduan }: { panduan: Panduan[] }) {
  return (
    <ul className="mt-2 divide-y divide-border border-y border-border">
      {panduan.map((g) => (
        <li key={g.slug}>
          <Link href={alamatPanduan(g.slug)} className="flex items-center gap-3 py-3 hover:text-primary">
            <span className="min-w-0">
              <span className="block text-sm font-medium">{g.judul}</span>
              <span className="block text-sm text-muted-foreground">{g.ringkasan}</span>
            </span>
            <ChevronRight className="ml-auto h-4 w-4 shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
