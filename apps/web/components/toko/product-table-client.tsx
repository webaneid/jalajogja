"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { Can, CanSave } from "@/components/dashboard/permission-context";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Pencil, Trash2, Package } from "lucide-react";
import { deleteProductAction } from "@/app/(dashboard)/app/[tenant]/toko/actions";

export type ProductRow = {
  id:          string;
  name:        string;
  sku:         string | null;
  thumbUrl:    string | null;
  priceLabel:  string;
  stock:       number;
  productType: string;
  status:      string;
  producerLabel?: string | null;   // admin-only; null = produk mitra / tanpa akses
};

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  active:   { label: "Aktif",      variant: "default"   },
  draft:    { label: "Draft",      variant: "secondary" },
  archived: { label: "Diarsipkan", variant: "outline"   },
  frozen:   { label: "Dibekukan",  variant: "destructive" },
};

const TYPE_MAP: Record<string, string> = {
  simple:   "Simple",
  variable: "Variasi",
};

export function ProductTable({ slug, products: initialProducts, showProducer = false }: { slug: string; products: ProductRow[]; showProducer?: boolean }) {
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [delId,    setDelId]    = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete(productId: string, name: string) {
    if (!confirm(`Hapus produk "${name}"? Aksi ini tidak bisa dibatalkan.`)) return;
    setDelId(productId);
    startTransition(async () => {
      const res = await deleteProductAction(slug, productId);
      if (res.success) {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
      } else {
        alert(res.error);
      }
      setDelId(null);
    });
  }

  return (
    <ResponsiveTable
      rows={products} rowKey={(p) => p.id}
      empty={<>Belum ada produk<CanSave module="toko"><span className="mt-1 block text-xs">Klik &quot;Produk Baru&quot; untuk mulai.</span></CanSave></>}
      columns={[
        { key: "name", header: "Produk", card: "title", className: "min-w-64", cell: (p) => (
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border bg-muted/30">
              {p.thumbUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.thumbUrl} alt={p.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground/30"><Package className="h-5 w-5" /></div>
              )}
            </div>
            <div className="min-w-0">
              <Link href={`/app/${slug}/toko/produk/${p.id}`} className="font-medium underline-offset-2 hover:underline">{p.name}</Link>
              {p.sku && <div className="mt-0.5 text-xs font-normal text-muted-foreground">SKU: {p.sku}</div>}
            </div>
          </div>
        ) },
        { key: "price", header: "Harga", cell: (p) => <span className="whitespace-nowrap">{p.priceLabel}</span> },
        { key: "stock", header: "Stok", cell: (p) => <span className="text-muted-foreground">{p.stock}</span> },
        ...(showProducer ? [{ key: "producer", header: "Produsen", cell: (p: (typeof products)[number]) => <span className="text-muted-foreground">{p.producerLabel ?? "—"}</span> }] : []),
        { key: "type", header: "Tipe", cell: (p) => <span className="text-muted-foreground">{TYPE_MAP[p.productType] ?? p.productType}</span> },
        { key: "status", header: "Status", cell: (p) => { const st = STATUS_MAP[p.status] ?? { label: p.status, variant: "outline" as const }; return <Badge variant={st.variant}>{st.label}</Badge>; } },
        { key: "actions", header: "", card: "actions", cell: (p) => (
          <div className="flex items-center justify-end gap-1">
            <Link href={`/app/${slug}/toko/produk/${p.id}`}><Button variant="ghost" size="icon" className="h-8 w-8" title="Lihat pembeli"><Eye className="h-3.5 w-3.5" /></Button></Link>
            <Link href={`/app/${slug}/toko/produk/${p.id}/edit`}><Button variant="ghost" size="icon" className="h-8 w-8" title="Edit produk"><Pencil className="h-3.5 w-3.5" /></Button></Link>
            <Can action="delete" module="toko">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => handleDelete(p.id, p.name)} disabled={isPending && delId === p.id} title="Hapus produk">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </Can>
          </div>
        ) },
      ]}
    />
  );
}
