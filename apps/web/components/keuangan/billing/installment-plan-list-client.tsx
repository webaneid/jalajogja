"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toggleInstallmentPlanAction, type InstallmentPlanListItem } from "@/app/(dashboard)/app/[tenant]/finance/billing/actions";

type Props = {
  slug: string;
  rows: InstallmentPlanListItem[];
};

function formatRp(n: number) {
  return "Rp " + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
}

export function InstallmentPlanListClient({ slug, rows }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleToggle(planId: string, field: "isActive" | "isPublished") {
    setPendingId(planId + field);
    startTransition(async () => {
      await toggleInstallmentPlanAction(slug, planId, field);
      router.refresh();
      setPendingId(null);
    });
  }

  const toggle = (r: (typeof rows)[number], field: "isActive" | "isPublished", on: string, off: string, onClass: string) => (
    <button type="button" disabled={pendingId === r.id + field} onClick={() => handleToggle(r.id, field)}
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors disabled:opacity-50 ${r[field] ? onClass : "bg-muted text-muted-foreground"}`}>
      {r[field] ? on : off}
    </button>
  );

  return (
    <ResponsiveTable
      rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/finance/billing/cicilan/${r.id}`}
      empty={<>Belum ada program cicilan. Klik &quot;Buat Program&quot; untuk mulai.</>}
      columns={[
        { key: "name", header: "Program", card: "title", cell: (r) => <span className="font-medium">{r.name}</span> },
        { key: "event", header: "Event / Tiket", cell: (r) => <span className="text-muted-foreground">{r.eventTitle ? <><span className="block">{r.eventTitle}</span><span className="block text-xs">{r.ticketName}</span></> : "—"}</span> },
        { key: "total", header: "Total", cell: (r) => <span className="whitespace-nowrap tabular-nums">{r.totalAmount != null ? formatRp(r.totalAmount) : "—"}</span> },
        { key: "terms", header: "Termin", cell: (r) => <span className="text-muted-foreground">{r.installmentCount}× / {r.intervalDays}hr</span> },
        { key: "enrolled", header: "Terdaftar", cell: (r) => r.enrolledCount },
        { key: "active", header: "Aktif", cell: (r) => toggle(r, "isActive", "Aktif", "Nonaktif", "bg-green-100 text-green-700") },
        { key: "published", header: "Publish", cell: (r) => toggle(r, "isPublished", "Tampil", "Tersembunyi", "bg-blue-100 text-blue-700") },
      ]}
    />
  );
}
