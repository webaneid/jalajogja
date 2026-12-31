"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toggleVoucherActiveAction, type VoucherListItem } from "@/app/(dashboard)/app/[tenant]/finance/billing/actions";

type Props = {
  slug: string;
  rows: VoucherListItem[];
};

function formatRp(n: number) {
  return "Rp " + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
}

function formatDiscount(r: VoucherListItem) {
  return r.discountType === "percentage" ? `${r.discountValue}%` : formatRp(r.discountValue);
}

const TARGET_LABELS: Record<string, string> = {
  product: "Produk", ticket: "Tiket Event", donation: "Donasi / Qurban",
};

export function VoucherListClient({ slug, rows }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleToggle(voucherId: string) {
    setPendingId(voucherId);
    startTransition(async () => {
      await toggleVoucherActiveAction(slug, voucherId);
      router.refresh();
      setPendingId(null);
    });
  }

  return (
    <ResponsiveTable
      rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/finance/billing/voucher/${r.id}`}
      empty={<>Belum ada voucher. Klik &quot;Buat Voucher&quot; untuk mulai.</>}
      columns={[
        { key: "code", header: "Kode", card: "title", cell: (r) => (
          <>
            <span className="font-mono font-medium">{r.code}</span>
            <span className="block text-xs font-normal text-muted-foreground">{r.name}</span>
            {r.ownerName && <span className="mt-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Promo Produsen · {r.ownerName}</span>}
          </>
        ) },
        { key: "target", header: "Berlaku Untuk", cell: (r) => (
          <span className="text-muted-foreground">{TARGET_LABELS[r.targetType] ?? r.targetType}{r.targetCount > 0 && <span className="block text-xs">{r.targetCount} item spesifik</span>}</span>
        ) },
        { key: "discount", header: "Diskon", cell: (r) => <span className="whitespace-nowrap font-medium tabular-nums">{formatDiscount(r)}</span> },
        { key: "used", header: "Dipakai", cell: (r) => <span className="text-muted-foreground">{r.usedCount}{r.usageLimit != null ? ` / ${r.usageLimit}` : ""}</span> },
        { key: "status", header: "Status", cell: (r) => (
          <button type="button" disabled={pendingId === r.id} onClick={() => handleToggle(r.id)}
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors disabled:opacity-50 ${r.isActive ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
            {r.isActive ? "Aktif" : "Nonaktif"}
          </button>
        ) },
      ]}
    />
  );
}
