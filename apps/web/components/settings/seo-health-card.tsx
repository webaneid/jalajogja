import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { SeoHealthItem } from "@/lib/seo-health.server";

export function SeoHealthCard({ items, baseUrl }: { items: SeoHealthItem[]; baseUrl: string }) {
  return (
    <div className="space-y-4">
      <div className="divide-y divide-border rounded-xl border border-border">
        {items.map((it) => (
          <Link key={it.label} href={it.href} className="flex items-start gap-3 p-4 hover:bg-muted/50">
            {it.ok
              ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />}
            <span className="text-sm">
              <span className="font-medium">{it.label}{it.count !== null ? `: ${it.count}` : it.ok ? ": sudah diisi" : ": belum diisi"}</span>
              <span className="block text-xs text-muted-foreground">{it.hint}</span>
            </span>
          </Link>
        ))}
      </div>
      <div className="rounded-xl border border-border p-4 text-sm">
        <p className="font-medium">Alamat umpan</p>
        <p className="mt-1 break-all text-xs text-muted-foreground">
          Google Merchant Center (produk): <a className="underline" href={`${baseUrl}/product-feed.xml`} target="_blank" rel="noopener noreferrer">{baseUrl}/product-feed.xml</a>
        </p>
        <p className="break-all text-xs text-muted-foreground">
          RSS berita: <a className="underline" href={`${baseUrl}/feed`} target="_blank" rel="noopener noreferrer">{baseUrl}/feed</a>
        </p>
        <p className="break-all text-xs text-muted-foreground">
          Ringkasan untuk layanan AI: <a className="underline" href={`${baseUrl}/llms.txt`} target="_blank" rel="noopener noreferrer">{baseUrl}/llms.txt</a>
        </p>
      </div>
    </div>
  );
}
